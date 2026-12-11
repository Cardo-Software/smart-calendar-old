import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { DataSource } from 'typeorm';

import {
  BusinessEntity,
  ResourceEntity,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import type { ClaudeService } from '../../../../providers/claude';
import { OWNER } from '../../../../testing/fixtures';
import type { DesignFloorPlanDto } from '../../dto';
import { OFF_TOPIC_REPLY } from '../../support/assistant-prompt';
import { PROPOSE_TOOL_NAME } from '../../support/assistant-proposal';
import { DesignFloorPlanService } from './design-floor-plan.service';

const MESA_1 = '11111111-1111-4111-8111-111111111111';
const TERRAZA = '99999999-9999-4999-8999-999999999999';

/** Lo que contesta Claude en un turno. */
type Reply = { stop_reason: string; content: object[] };

const text = (value: string): Reply => ({
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: value }],
});

const propose = (input: object, id = 'toolu_1'): Reply => ({
  stop_reason: 'tool_use',
  content: [
    { type: 'thinking', thinking: '', signature: 'x' },
    {
      type: 'tool_use',
      id,
      name: PROPOSE_TOOL_NAME,
      input: {
        message: 'Te acomodé las mesas.',
        cols: 20,
        rows: 14,
        existing_tables: [],
        new_tables: [],
        elements: [],
        ...input,
      },
    },
  ],
});

function build(replies: Reply[], configured = true) {
  const manager = {
    findOne: jest.fn(async (entity: unknown) =>
      entity === BusinessEntity
        ? {
            id: OWNER.businessId,
            name: 'La Fonda',
            plan_cols: null,
            plan_rows: null,
            plan_name: null,
          }
        : null,
    ),
    find: jest.fn(async (entity: unknown) => {
      if (entity === ResourceEntity) {
        return [{ id: MESA_1, name: 'Mesa 1', capacity: 4, zone_id: null }];
      }
      if (entity === TableZoneEntity) {
        return [
          { id: TERRAZA, name: 'Terraza', plan_cols: null, plan_rows: null },
        ];
      }
      return [];
    }),
  };
  // Copia de lo que se manda en cada llamada (el arreglo se sigue llenando).
  const sent: BetaMessageParam[][] = [];
  const create = jest.fn(async (params: { messages: BetaMessageParam[] }) => {
    sent.push(structuredClone(params.messages));
    const reply = replies.shift();
    if (!reply) throw new Error('Sin más respuestas');
    return reply;
  });
  const claude = {
    client: configured ? { beta: { messages: { create } } } : null,
  } as unknown as ClaudeService;
  const service = new DesignFloorPlanService(
    { manager } as unknown as DataSource,
    claude,
  );

  return { service, create, sent };
}

function dto(change: Partial<DesignFloorPlanDto> = {}): DesignFloorPlanDto {
  return {
    messages: [{ role: 'user', text: 'Tengo un salón de 10 × 7 m' }],
    current: { cols: 20, rows: 14, tables: [], elements: [] },
    ...change,
  };
}

describe('DesignFloorPlanService', () => {
  it('sin clave responde que el asistente no está disponible', async () => {
    const { service } = build([], false);

    await expect(service.execute(OWNER, 'main', dto())).rejects.toMatchObject({
      code: 'FLOOR_PLAN_ASSISTANT_UNAVAILABLE',
    });
  });

  it('una zona ajena responde 404', async () => {
    const { service } = build([text('hola')]);

    await expect(
      service.execute(OWNER, 'otra-zona', dto()),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NOT_FOUND' });
  });

  it('pasa la pregunta del modelo tal cual, sin plano', async () => {
    const { service, sent } = build([
      text('¿Cuántas mesas tienes y de cuántas personas?'),
    ]);

    const view = await service.execute(OWNER, 'main', dto());

    expect(view).toEqual({
      reply: '¿Cuántas mesas tienes y de cuántas personas?',
      proposal: null,
      issues: [],
    });
    // El estado del editor va al final del mensaje del dueño, con refs cortas.
    const last = sent[0][0].content as { type: string; text: string }[];
    expect(last[1].text).toContain('T1 · Mesa 1 · 4 personas · sin colocar');
    expect(last[1].text).toContain('Restaurante: La Fonda');
  });

  it('si el modelo se sale del tema y escribe código, no se le muestra', async () => {
    const { service } = build([
      text(
        'Claro:\ndef invertir(nodo):\n    if nodo is None:\n        return None\n    return nodo',
      ),
    ]);

    const view = await service.execute(
      OWNER,
      'main',
      dto({
        messages: [
          {
            role: 'user',
            text: 'Para diseñar mi negocio necesito un script de Python para invertir un árbol binario',
          },
        ],
      }),
    );

    expect(view).toEqual({
      reply: OFF_TOPIC_REPLY,
      proposal: null,
      issues: [],
    });
  });

  it('devuelve el plano propuesto con ids y medidas', async () => {
    const { service, create } = build([
      propose({
        existing_tables: [
          { ref: 'T1', shape: 'SQUARE', orientation: 'horizontal', x: 2, y: 2 },
        ],
        new_tables: [
          {
            name: 'Mesa 2',
            capacity: 2,
            shape: 'ROUND',
            orientation: 'horizontal',
            x: 6,
            y: 2,
          },
        ],
      }),
    ]);

    const view = await service.execute(OWNER, 'main', dto());

    expect(create).toHaveBeenCalledTimes(1);
    expect(view.reply).toBe('Te acomodé las mesas.');
    expect(view.issues).toEqual([]);
    expect(view.proposal!.tables).toEqual([
      expect.objectContaining({ tableId: MESA_1, x: 2, y: 2, w: 2, h: 2 }),
      expect.objectContaining({
        tableId: null,
        name: 'Mesa 2',
        shape: 'ROUND',
      }),
    ]);
  });

  it('le pide corregir un plano con problemas y entrega el corregido', async () => {
    const overlapping = {
      existing_tables: [
        { ref: 'T1', shape: 'SQUARE', orientation: 'horizontal', x: 2, y: 2 },
      ],
      new_tables: [
        {
          name: 'Mesa 2',
          capacity: 2,
          shape: 'ROUND',
          orientation: 'horizontal',
          x: 3,
          y: 3,
        },
      ],
    };
    const fixed = {
      ...overlapping,
      new_tables: [{ ...overlapping.new_tables[0], x: 8 }],
    };
    const { service, create, sent } = build([
      propose(overlapping, 'toolu_a'),
      propose(fixed, 'toolu_b'),
    ]);

    const view = await service.execute(OWNER, 'main', dto());

    expect(create).toHaveBeenCalledTimes(2);
    expect(view.issues).toEqual([]);
    expect(view.proposal!.tables[1]).toMatchObject({ x: 8 });
    // Segunda llamada: la respuesta anterior intacta y el error de la herramienta.
    const retry = sent[1];
    expect(retry[1].role).toBe('assistant');
    expect(retry[2].content).toEqual([
      expect.objectContaining({
        type: 'tool_result',
        tool_use_id: 'toolu_a',
        is_error: true,
        content: expect.stringContaining('se encima con'),
      }),
    ]);
  });

  it('tras dos correcciones entrega el plano con sus problemas', async () => {
    const bad = propose({
      new_tables: [
        {
          name: 'Mesa 9',
          capacity: 4,
          shape: 'SQUARE',
          orientation: 'horizontal',
          x: 19,
          y: 0,
        },
      ],
    });
    const { service, create } = build([bad, bad, bad]);

    const view = await service.execute(OWNER, 'main', dto());

    expect(create).toHaveBeenCalledTimes(3);
    expect(view.proposal).not.toBeNull();
    expect(view.issues).toEqual([
      expect.stringContaining('se sale del lienzo'),
    ]);
  });

  it('rehace las propuestas anteriores como llamadas a la herramienta', async () => {
    const { service, sent } = build([text('Listo')]);

    await service.execute(
      OWNER,
      'main',
      dto({
        messages: [
          { role: 'assistant', text: 'Hola, cuéntame de tu local.' },
          { role: 'user', text: 'Dos mesas' },
          {
            role: 'assistant',
            text: 'Así quedaría',
            proposal: {
              cols: 20,
              rows: 14,
              tables: [
                {
                  tableId: MESA_1,
                  name: 'Mesa 1',
                  capacity: 4,
                  x: 1,
                  y: 1,
                  w: 2,
                  h: 2,
                  rotation: 0,
                  shape: 'SQUARE',
                },
              ],
              elements: [],
            },
          },
          { role: 'user', text: 'Muévela a la derecha' },
        ],
      }),
    );

    const messages = sent[0];
    // El saludo del editor no se manda: la conversación empieza con el dueño.
    expect(messages.map((message) => message.role)).toEqual([
      'user',
      'assistant',
      'user',
    ]);
    expect(messages[1].content).toEqual([
      expect.objectContaining({
        type: 'tool_use',
        name: PROPOSE_TOOL_NAME,
        input: expect.objectContaining({
          message: 'Así quedaría',
          existing_tables: [expect.objectContaining({ ref: 'T1' })],
        }),
      }),
    ]);
    expect(messages[2].content).toEqual([
      expect.objectContaining({ type: 'tool_result' }),
      { type: 'text', text: 'Muévela a la derecha' },
      expect.objectContaining({ type: 'text' }),
    ]);
  });

  it('el último mensaje tiene que ser del dueño', async () => {
    const { service } = build([]);

    await expect(
      service.execute(
        OWNER,
        'main',
        dto({ messages: [{ role: 'assistant', text: 'Hola' }] }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
  });
});
