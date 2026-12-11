import { randomUUID } from 'node:crypto';

import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessage,
  BetaMessageParam,
  BetaToolResultBlockParam,
  BetaToolUseBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ACTIVE_BOOKING_STATUSES,
  ClientAssistantMessageEntity,
  ClientEntity,
  ResourceScheduleEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClaudeService } from '../../../../providers/claude';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import { GetAvailabilityApi } from '../../../availability';
import { ListClientBookingsApi } from '../../../bookings/services/list-client-bookings';
import {
  BusinessRuleException,
  ErrorCode,
  InternalException,
  RateLimitException,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { looksLikeCode } from '../../../floor-plans/support/assistant-scope';
import { GetPublicBusinessApi } from '../../../public-business/services/get-public-business';
import type {
  AskBookingAssistantDto,
  BookingAssistantReplyView,
  BookingProposalView,
} from '../../dto';
import {
  BOOKING_ASSISTANT_SYSTEM,
  NO_ANSWER,
  OFF_TOPIC_REPLY,
  PROPOSAL_ONLY,
} from '../../support/assistant-prompt';
import {
  BOOKING_ASSISTANT_TOOLS,
  BookingAssistantTools,
  CHECK_TOOL_NAME,
  PROPOSE_TOOL_NAME,
  type CheckInput,
  type ProposeInput,
} from '../../support/assistant-tools';
import {
  ASSISTANT_DAYS_AHEAD,
  MONTHLY_ASSISTANT_MESSAGES,
  periodOf,
} from '../../support/booking-assistant-limits';
import { buildCatalog, describeContext } from '../../support/business-context';
import { AskBookingAssistantApi } from './ask-booking-assistant.api';

export const BOOKING_ASSISTANT_MODEL = 'claude-sonnet-5-5';

/** Vueltas de herramientas por pregunta: consultar, corregir, proponer. */
const MAX_STEPS = 6;

interface Answer {
  reply: string;
  proposal: BookingProposalView | null;
}

@Injectable()
export class AskBookingAssistantService extends AskBookingAssistantApi {
  private readonly logger = new Logger(AskBookingAssistantService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly publicBusiness: GetPublicBusinessApi,
    private readonly availability: GetAvailabilityApi,
    private readonly bookings: ListClientBookingsApi,
    private readonly claude: ClaudeService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    dto: AskBookingAssistantDto,
  ): Promise<BookingAssistantReplyView> {
    const anthropic = this.claude.client;

    if (!anthropic) {
      throw new BusinessRuleException(
        ErrorCode.BOOKING_ASSISTANT_UNAVAILABLE,
        'El asistente no está disponible por ahora.',
      );
    }

    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const today = this.clock.currentDayIn(business.timezone);
    const period = periodOf(today);
    const question = dto.text.trim();
    const { id, used, clientName } = await this.reserve(
      actor,
      period,
      question,
    );
    const repo = this.dataSource.getRepository(ClientAssistantMessageEntity);

    try {
      const [view, upcoming, history] = await Promise.all([
        this.publicBusiness.execute(business.slug),
        this.bookings.execute({
          businessId: actor.businessId,
          clientId: actor.id,
          scope: 'upcoming',
        }),
        repo.find({
          where: {
            business_id: actor.businessId,
            client_id: actor.id,
            period,
            reply: Not(IsNull()),
          },
          order: { created_at: 'ASC' },
        }),
      ]);
      const catalog = buildCatalog(view);
      const schedules = catalog.resources.length
        ? await this.dataSource.getRepository(ResourceScheduleEntity).find({
            where: { resource_id: In(catalog.resources.map((r) => r.id)) },
          })
        : [];
      const active = upcoming.filter((booking) =>
        ACTIVE_BOOKING_STATUSES.includes(booking.status),
      );

      const context = describeContext({
        business: view,
        catalog,
        schedules,
        today,
        nowMinute: this.clock.currentMinuteOfDayIn(business.timezone),
        clientName,
        bookings: active,
        proposed: history.flatMap((row) =>
          row.proposal ? [row.proposal as unknown as BookingProposalView] : [],
        ),
        remainingAfter: MONTHLY_ASSISTANT_MESSAGES - used - 1,
        daysAhead: ASSISTANT_DAYS_AHEAD,
      });

      const messages: BetaMessageParam[] = [
        ...history.flatMap((row): BetaMessageParam[] => [
          { role: 'user', content: row.question },
          { role: 'assistant', content: row.reply || NO_ANSWER },
        ]),
        {
          role: 'user',
          content: [
            { type: 'text', text: context },
            { type: 'text', text: `<pregunta>\n${question}\n</pregunta>` },
          ],
        },
      ];

      const tools = new BookingAssistantTools(this.availability, {
        businessId: actor.businessId,
        catalog,
        today,
        daysAhead: ASSISTANT_DAYS_AHEAD,
        activeBookings: active.length,
      });

      const answer = await this.answer(anthropic, messages, tools, actor);

      await repo.save({
        id,
        reply: answer.reply,
        proposal: answer.proposal as unknown as Record<string, unknown> | null,
      });

      return {
        exchange: {
          id,
          question,
          reply: answer.reply,
          proposal: answer.proposal,
          createdAt: this.clock.now().toISOString(),
        },
        limit: MONTHLY_ASSISTANT_MESSAGES,
        remaining: Math.max(0, MONTHLY_ASSISTANT_MESSAGES - used - 1),
      };
    } catch (error) {
      // Sin respuesta, la pregunta no cuenta.
      await repo.delete({ id });
      throw error;
    }
  }

  /**
   * Aparta la pregunta dentro del cupo del mes. Bloquear la fila del cliente
   * pone en fila sus preguntas simultáneas: dos pestañas no se pasan del tope.
   */
  private async reserve(
    actor: RequestActor,
    period: string,
    question: string,
  ): Promise<{ id: string; used: number; clientName: string }> {
    return this.dataSource.transaction(async (manager) => {
      const client = await manager.findOne(ClientEntity, {
        where: { id: actor.id, business_id: actor.businessId },
        select: ['id', 'name', 'deleted_at'],
        lock: { mode: 'pessimistic_write' },
      });

      if (!client || client.deleted_at) {
        throw new ResourceNotFoundException(
          ErrorCode.CLIENT_NOT_FOUND,
          'El cliente no existe.',
        );
      }

      const used = await manager.count(ClientAssistantMessageEntity, {
        where: {
          business_id: actor.businessId,
          client_id: actor.id,
          period,
        },
      });

      if (used >= MONTHLY_ASSISTANT_MESSAGES) {
        throw new BusinessRuleException(
          ErrorCode.BOOKING_ASSISTANT_LIMIT_REACHED,
          `Ya usaste tus ${MONTHLY_ASSISTANT_MESSAGES} preguntas de este mes. Puedes reservar con el formulario o llamar al negocio.`,
          { limit: MONTHLY_ASSISTANT_MESSAGES },
        );
      }

      const id = randomUUID();
      await manager.insert(ClientAssistantMessageEntity, {
        id,
        business_id: actor.businessId,
        client_id: actor.id,
        period,
        question,
        reply: null,
        proposal: null,
      });

      return { id, used, clientName: client.name };
    });
  }

  /** Conversa con el modelo hasta que conteste o deje una reserva lista. */
  private async answer(
    anthropic: Anthropic,
    messages: BetaMessageParam[],
    tools: BookingAssistantTools,
    actor: RequestActor,
  ): Promise<Answer> {
    for (let step = 0; step < MAX_STEPS; step++) {
      const response = await this.ask(anthropic, messages);

      if (response.stop_reason === 'refusal') {
        return { reply: NO_ANSWER, proposal: null };
      }

      const text = response.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text.trim())
        .filter(Boolean)
        .join('\n\n');
      const calls = response.content.filter(
        (block): block is BetaToolUseBlock => block.type === 'tool_use',
      );

      if (!calls.length || response.stop_reason === 'max_tokens') {
        return {
          reply: this.inScope(text, actor) || NO_ANSWER,
          proposal: null,
        };
      }

      const results: BetaToolResultBlockParam[] = [];

      for (const call of calls) {
        if (call.name === PROPOSE_TOOL_NAME) {
          const input = call.input as ProposeInput;
          const outcome = await tools.propose(input);

          if (outcome.ok) {
            const reply = [text, input.message?.trim()]
              .filter(Boolean)
              .join('\n\n');
            return {
              reply: this.inScope(reply, actor, PROPOSAL_ONLY) || PROPOSAL_ONLY,
              proposal: outcome.value,
            };
          }

          results.push(toolError(call, outcome.error));
        } else if (call.name === CHECK_TOOL_NAME) {
          const outcome = await tools.check(call.input as CheckInput);
          results.push(
            outcome.ok
              ? {
                  type: 'tool_result',
                  tool_use_id: call.id,
                  content: outcome.value,
                }
              : toolError(call, outcome.error),
          );
        } else {
          results.push(toolError(call, 'Esa herramienta no existe.'));
        }
      }

      messages.push(
        { role: 'assistant', content: response.content },
        { role: 'user', content: results },
      );
    }

    this.logger.warn(
      `El asistente de reservas no terminó en ${MAX_STEPS} vueltas (negocio ${actor.businessId}).`,
    );
    return { reply: NO_ANSWER, proposal: null };
  }

  /** El texto para el cliente, o el aviso de alcance si se salió del tema. */
  private inScope(
    text: string,
    actor: RequestActor,
    replacement = OFF_TOPIC_REPLY,
  ): string {
    if (!looksLikeCode(text)) return text;

    this.logger.warn(
      `Respuesta del asistente de reservas fuera de tema reemplazada (negocio ${actor.businessId}).`,
    );
    return replacement;
  }

  private async ask(
    anthropic: Anthropic,
    messages: BetaMessageParam[],
  ): Promise<BetaMessage> {
    try {
      return await anthropic.beta.messages.create({
        model: BOOKING_ASSISTANT_MODEL,
        max_tokens: 8000,
        // El cliente espera con el chat abierto: poco razonamiento basta para
        // leer fechas y consultar la agenda.
        output_config: { effort: 'low' },
        system: BOOKING_ASSISTANT_SYSTEM,
        tools: BOOKING_ASSISTANT_TOOLS,
        messages,
        // Instrucciones y herramientas fijas: se cachean entre preguntas.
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
        ErrorCode.BOOKING_ASSISTANT_FAILED,
        'El asistente no pudo responder. Intenta de nuevo; esta pregunta no se cuenta.',
      );
    }
  }
}

function toolError(
  call: BetaToolUseBlock,
  error: string,
): BetaToolResultBlockParam {
  return {
    type: 'tool_result',
    tool_use_id: call.id,
    is_error: true,
    content: error,
  };
}
