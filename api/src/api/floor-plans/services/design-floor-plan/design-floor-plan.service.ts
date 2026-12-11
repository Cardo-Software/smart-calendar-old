import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaContentBlockParam,
  BetaMessage,
  BetaMessageParam,
  BetaToolUseBlock,
  BetaToolUseBlockParam,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { BusinessEntity } from '../../../../domain/smart_calendar/entities';
import { ClaudeService } from '../../../../providers/claude';
import type { RequestActor } from '../../../authentication';
import {
  BusinessRuleException,
  ErrorCode,
  InternalException,
  RateLimitException,
  ResourceNotFoundException,
  ValidationException,
} from '../../../common/exceptions';
import type {
  AssistantMessageDto,
  DesignFloorPlanDto,
  FloorPlanAssistantView,
} from '../../dto';
import {
  describeEditorState,
  FLOOR_PLAN_ASSISTANT_SYSTEM,
  OFF_TOPIC_REPLY,
} from '../../support/assistant-prompt';
import {
  PROPOSE_FLOOR_PLAN_TOOL,
  PROPOSE_TOOL_NAME,
  resolveProposal,
  toProposalInput,
  type AssistantCanvas,
  type ProposalInput,
} from '../../support/assistant-proposal';
import { looksLikeCode } from '../../support/assistant-scope';
import { loadFloorPlans } from '../../support/load-floor-plans';
import { DesignFloorPlanApi } from './design-floor-plan.api';

export const ASSISTANT_MODEL = 'claude-sonnet-5-5';

/** Veces que se le pide al modelo corregir una propuesta con problemas. */
const MAX_FIXES = 2;

const SHOWN_TO_OWNER =
  'Propuesta mostrada al dueño en el editor; no se ha guardado.';

const NO_ANSWER =
  'No pude armar una respuesta esta vez. ¿Me lo describes de otra forma?';

/** Lo que acompaña a un plano cuando el texto del modelo no se puede mostrar. */
const PROPOSAL_ONLY =
  'Te dejo el plano propuesto. Dime qué quieres cambiar del local.';

@Injectable()
export class DesignFloorPlanService extends DesignFloorPlanApi {
  private readonly logger = new Logger(DesignFloorPlanService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly claude: ClaudeService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    planId: string,
    dto: DesignFloorPlanDto,
  ): Promise<FloorPlanAssistantView> {
    const client = this.claude.client;

    if (!client) {
      throw new BusinessRuleException(
        ErrorCode.FLOOR_PLAN_ASSISTANT_UNAVAILABLE,
        'El asistente del plano no está disponible por ahora.',
      );
    }
    if (dto.messages[dto.messages.length - 1].role !== 'user') {
      throw new ValidationException(
        ErrorCode.INVALID_REQUEST,
        'El último mensaje debe ser del dueño.',
      );
    }

    const manager = this.dataSource.manager;
    const [canvases, business] = await Promise.all([
      loadFloorPlans(manager, actor.businessId),
      manager.findOne(BusinessEntity, { where: { id: actor.businessId } }),
    ]);
    const open = canvases.find((canvas) => canvas.id === planId);

    if (!open) {
      throw new ResourceNotFoundException(
        ErrorCode.TABLE_ZONE_NOT_FOUND,
        'La zona no existe.',
        { zoneId: planId },
      );
    }

    const canvas: AssistantCanvas = {
      tables: open.tables.map((table, index) => ({
        ref: `T${index + 1}`,
        id: table.id,
        name: table.name,
        capacity: table.capacity,
      })),
      otherTableNames: canvases
        .filter((other) => other.id !== planId)
        .flatMap((other) => other.tables.map((table) => table.name)),
    };

    const state = describeEditorState({
      businessName: business?.name ?? 'Restaurante',
      planName: open.name ?? 'Salón principal',
      canvas,
      current: dto.current,
    });
    const messages = toModelMessages(dto.messages, canvas, state);

    for (let attempt = 0; ; attempt++) {
      const response = await this.ask(client, messages);
      const text = response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text.trim())
        .filter(Boolean)
        .join('\n\n');

      if (response.stop_reason === 'refusal') {
        return { reply: NO_ANSWER, proposal: null, issues: [] };
      }

      const call = response.content.find(
        (block): block is BetaToolUseBlock =>
          block.type === 'tool_use' && block.name === PROPOSE_TOOL_NAME,
      );

      if (!call || response.stop_reason === 'max_tokens') {
        return {
          reply: this.inScope(text, actor) || NO_ANSWER,
          proposal: null,
          issues: [],
        };
      }

      const input = call.input as ProposalInput;
      const { proposal, errors } = resolveProposal(input, canvas);
      const reply = [text, input.message?.trim()].filter(Boolean).join('\n\n');

      if (!errors.length || attempt >= MAX_FIXES) {
        if (errors.length) {
          this.logger.warn(
            `Propuesta con ${errors.length} problemas tras ${MAX_FIXES} correcciones (negocio ${actor.businessId}).`,
          );
        }

        return {
          reply: this.inScope(reply, actor, PROPOSAL_ONLY) || PROPOSAL_ONLY,
          proposal,
          issues: errors,
        };
      }

      // Se le devuelven los problemas para que mande el plano corregido.
      messages.push(
        { role: 'assistant', content: response.content },
        {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: call.id,
              is_error: true,
              content: `El plano tiene problemas; el dueño todavía no lo ve. Corrígelos y vuelve a llamar ${PROPOSE_TOOL_NAME} con el plano completo:\n- ${errors.join('\n- ')}`,
            },
          ],
        },
      );
    }
  }

  /**
   * El texto que se le muestra al dueño, o el aviso de alcance si el modelo
   * se salió del diseño del local (por ejemplo, si escribió código).
   */
  private inScope(
    text: string,
    actor: RequestActor,
    replacement = OFF_TOPIC_REPLY,
  ): string {
    if (!looksLikeCode(text)) return text;

    this.logger.warn(
      `Respuesta del asistente fuera de tema reemplazada (negocio ${actor.businessId}).`,
    );
    return replacement;
  }

  private async ask(
    client: Anthropic,
    messages: BetaMessageParam[],
  ): Promise<BetaMessage> {
    try {
      return await client.beta.messages.create({
        model: ASSISTANT_MODEL,
        max_tokens: 16000,
        // Diseñar un plano pide pensar un poco; medium deja la espera corta.
        output_config: { effort: 'medium' },
        system: FLOOR_PLAN_ASSISTANT_SYSTEM,
        tools: [PROPOSE_FLOOR_PLAN_TOOL],
        messages,
        // Instrucciones y herramienta fijas: se cachean entre turnos.
        cache_control: { type: 'ephemeral' },
        // Si un filtro de seguridad rechaza la petición, la reintenta otro modelo.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) {
        throw new RateLimitException(
          ErrorCode.TOO_MANY_REQUESTS,
          'El asistente está muy ocupado. Intenta de nuevo en un minuto.',
        );
      }
      if (error instanceof Anthropic.APIError) {
        this.logger.error(
          `Claude respondió ${error.status ?? 'sin estado'}: ${error.message}`,
        );
      } else {
        this.logger.error(`Fallo al llamar a Claude: ${String(error)}`);
      }

      throw new InternalException(
        ErrorCode.FLOOR_PLAN_ASSISTANT_FAILED,
        'El asistente no pudo responder. Intenta de nuevo.',
      );
    }
  }
}

/**
 * La conversación del editor en el formato de la API. Cada propuesta anterior
 * vuelve como una llamada a la herramienta (con su resultado al inicio del
 * siguiente mensaje del dueño) y el estado del editor va al final del último.
 */
export function toModelMessages(
  history: AssistantMessageDto[],
  canvas: AssistantCanvas,
  state: string,
): BetaMessageParam[] {
  const messages: BetaMessageParam[] = [];
  let pendingResult: string | null = null;
  // La conversación empieza siempre con el dueño: un saludo previo no cuenta.
  const start = history.findIndex((message) => message.role === 'user');

  history.forEach((message, index) => {
    const last = index === history.length - 1;

    if (index < start) return;

    if (message.role === 'assistant') {
      if (message.proposal) {
        const id = `toolu_prev_${index}`;
        const call: BetaToolUseBlockParam = {
          type: 'tool_use',
          id,
          name: PROPOSE_TOOL_NAME,
          input: toProposalInput(message.proposal, message.text, canvas),
        };
        messages.push({ role: 'assistant', content: [call] });
        pendingResult = id;
      } else if (message.text.trim()) {
        messages.push({ role: 'assistant', content: message.text });
      }
      return;
    }

    const content: BetaContentBlockParam[] = [];
    if (pendingResult) {
      content.push({
        type: 'tool_result',
        tool_use_id: pendingResult,
        content: SHOWN_TO_OWNER,
      });
      pendingResult = null;
    }
    content.push({ type: 'text', text: message.text.trim() || '(sin texto)' });
    if (last) content.push({ type: 'text', text: state });

    messages.push({ role: 'user', content });
  });

  return messages;
}
