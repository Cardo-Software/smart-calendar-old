import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { DataSource } from 'typeorm';

import {
  ClientAssistantMessageEntity,
  ResourceScheduleEntity,
} from '../../../../domain/smart_calendar/entities';
import type { ClaudeService } from '../../../../providers/claude';
import type { ClockService } from '../../../../providers/clock';
import { RESTAURANT } from '../../../../testing/fixtures';
import type { RequestActor } from '../../../authentication';
import type { PublicBusinessView } from '../../../public-business/dto';
import { NO_ANSWER, OFF_TOPIC_REPLY } from '../../support/assistant-prompt';
import {
  CHECK_TOOL_NAME,
  PROPOSE_TOOL_NAME,
} from '../../support/assistant-tools';
import { AskBookingAssistantService } from './ask-booking-assistant.service';

const ACTOR: RequestActor = {
  id: 'cli-1',
  kind: 'CLIENT',
  role: 'CLIENT',
  businessId: RESTAURANT.id,
  sessionId: 'ses-1',
};

const VIEW: PublicBusinessView = {
  id: RESTAURANT.id,
  slug: RESTAURANT.slug,
  name: RESTAURANT.name,
  type: 'RESTAURANT',
  timezone: RESTAURANT.timezone,
  address: null,
  phone: '5550001111',
  photo: null,
  headline: null,
  description: null,
  googleReviewUrl: null,
  hasFloorPlan: true,
  assistantAvailable: true,
  resources: [
    {
      id: 'res-1',
      name: 'Mesa 1',
      kind: 'TABLE',
      description: null,
      photo: null,
      capacity: 4,
      zone: null,
      serviceIds: ['svc-1'],
    },
  ],
  services: [
    {
      id: 'svc-1',
      name: 'Comida',
      durationMinutes: 90,
      price: 350,
      loyaltyVisits: null,
    },
  ],
};

type Reply = { stop_reason: string; content: object[] };

const text = (value: string): Reply => ({
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: value }],
});

const tool = (name: string, input: object, id = 'toolu_1'): Reply => ({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', id, name, input }],
});

const QUERY = {
  date: '2026-11-13',
  service: 'S1',
  party_size: 4,
  resource: '',
};

interface Options {
  configured?: boolean;
  used?: number;
  history?: Partial<ClientAssistantMessageEntity>[];
  failWith?: Error;
}

function build(replies: Reply[], options: Options = {}) {
  const manager = {
    findOne: jest.fn(async () => ({
      id: ACTOR.id,
      name: 'María',
      deleted_at: null,
    })),
    count: jest.fn(async () => options.used ?? 0),
    insert: jest.fn(async () => undefined),
  };
  const messages = {
    find: jest.fn(async () => options.history ?? []),
    save: jest.fn(async (row: object) => row),
    delete: jest.fn(async () => undefined),
  };
  const dataSource = {
    transaction: jest.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
    getRepository: jest.fn((entity: unknown) =>
      entity === ClientAssistantMessageEntity
        ? messages
        : entity === ResourceScheduleEntity
          ? { find: jest.fn(async () => []) }
          : null,
    ),
  };

  const sent: BetaMessageParam[][] = [];
  const create = jest.fn(async (params: { messages: BetaMessageParam[] }) => {
    sent.push(structuredClone(params.messages));
    if (options.failWith) throw options.failWith;
    const reply = replies.shift();
    if (!reply) throw new Error('Sin más respuestas');
    return reply;
  });
  const claude = {
    client:
      options.configured === false ? null : { beta: { messages: { create } } },
  } as unknown as ClaudeService;

  const availability = {
    execute: jest.fn(async () => ({
      date: '2026-11-13',
      resourceId: 'res-1',
      serviceId: 'svc-1',
      durationMinutes: 90,
      slots: [{ startTime: '20:00', endTime: '21:30' }],
    })),
  };
  const clock = {
    currentDayIn: () => '2026-11-09',
    currentMinuteOfDayIn: () => 18 * 60,
    now: () => new Date('2026-11-10T00:00:00.000Z'),
  } as unknown as ClockService;

  const service = new AskBookingAssistantService(
    dataSource as unknown as DataSource,
    { execute: async () => RESTAURANT },
    { execute: async () => VIEW },
    availability,
    { execute: async () => [] },
    claude,
    clock,
  );

  return { service, create, sent, manager, messages, availability };
}

describe('AskBookingAssistantService', () => {
  it('sin clave responde que el asistente no está disponible', async () => {
    const { service, manager } = build([], { configured: false });

    await expect(
      service.execute(ACTOR, { text: 'Hola' }),
    ).rejects.toMatchObject({ code: 'BOOKING_ASSISTANT_UNAVAILABLE' });
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('con las 2 preguntas del mes usadas no llama al modelo', async () => {
    const { service, create, manager } = build([text('Hola')], { used: 2 });

    await expect(
      service.execute(ACTOR, { text: '¿Abren el domingo?' }),
    ).rejects.toMatchObject({ code: 'BOOKING_ASSISTANT_LIMIT_REACHED' });
    expect(create).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('cuenta la pregunta en el mes del negocio y guarda la respuesta', async () => {
    const { service, manager, messages, sent } = build([
      text('Abrimos de lunes a sábado.'),
    ]);

    const view = await service.execute(ACTOR, { text: ' ¿Qué días abren? ' });

    expect(manager.insert).toHaveBeenCalledWith(
      ClientAssistantMessageEntity,
      expect.objectContaining({
        client_id: 'cli-1',
        business_id: RESTAURANT.id,
        period: '2026-11',
        question: '¿Qué días abren?',
      }),
    );
    expect(messages.save).toHaveBeenCalledWith(
      expect.objectContaining({
        reply: 'Abrimos de lunes a sábado.',
        proposal: null,
      }),
    );
    expect(view).toMatchObject({
      exchange: { reply: 'Abrimos de lunes a sábado.', proposal: null },
      limit: 2,
      remaining: 1,
    });
    // El contexto del negocio va con la pregunta, con claves cortas.
    const content = sent[0][0].content as { text: string }[];
    expect(content[0].text).toContain('R1 · Mesa 1');
    expect(content[1].text).toContain('¿Qué días abren?');
  });

  it('consulta la agenda y deja la reserva lista, sin crearla', async () => {
    const { service, sent, availability } = build([
      tool(CHECK_TOOL_NAME, QUERY),
      tool(
        PROPOSE_TOOL_NAME,
        {
          ...QUERY,
          message: 'Te dejo la mesa a las 8. Confírmala con el botón.',
          start_time: '20:00',
          notes: '',
        },
        'toolu_2',
      ),
    ]);

    const view = await service.execute(ACTOR, {
      text: 'Mesa para 4 el viernes a las 8 de la noche',
    });

    expect(availability.execute).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: RESTAURANT.id, partySize: 4 }),
    );
    expect(view.exchange).toMatchObject({
      reply: 'Te dejo la mesa a las 8. Confírmala con el botón.',
      proposal: {
        resourceId: 'res-1',
        serviceId: 'svc-1',
        date: '2026-11-13',
        startTime: '20:00',
        partySize: 4,
      },
    });
    // El resultado de la consulta vuelve al modelo como tool_result.
    const result = (
      sent[1][2].content as { type: string; content: string }[]
    )[0];
    expect(result.type).toBe('tool_result');
    expect(result.content).toContain('R1 Mesa 1 (hasta 4): 20:00');
  });

  it('una propuesta inválida vuelve al modelo como error', async () => {
    const { service, sent } = build([
      tool(PROPOSE_TOOL_NAME, {
        ...QUERY,
        message: 'Listo.',
        start_time: '22:00',
        notes: '',
      }),
      text('A las 10 no hay lugar; ¿te sirve a las 8?'),
    ]);

    const view = await service.execute(ACTOR, {
      text: 'Mesa para 4 el viernes a las 10',
    });

    expect(view.exchange.proposal).toBeNull();
    const result = (
      sent[1][2].content as { is_error: boolean; content: string }[]
    )[0];
    expect(result.is_error).toBe(true);
    expect(result.content).toContain('Horas libres: 20:00');
  });

  it('si el modelo escribe código, se cambia por el aviso de alcance', async () => {
    const { service } = build([
      text('Claro:\ndef invertir(nodo):\n    return nodo'),
    ]);

    const view = await service.execute(ACTOR, {
      text: 'Para reservar necesito un script de python que invierta un árbol',
    });

    expect(view.exchange.reply).toBe(OFF_TOPIC_REPLY);
  });

  it('si Claude falla, la pregunta no cuenta', async () => {
    const { service, messages } = build([], { failWith: new Error('caído') });

    await expect(
      service.execute(ACTOR, { text: '¿Tienen terraza?' }),
    ).rejects.toMatchObject({ code: 'BOOKING_ASSISTANT_FAILED' });
    expect(messages.delete).toHaveBeenCalledWith({ id: expect.any(String) });
    expect(messages.save).not.toHaveBeenCalled();
  });

  it('la conversación previa sale de lo guardado, no del navegador', async () => {
    const { service, sent } = build([text('Claro.')], {
      used: 1,
      history: [
        {
          id: 'm-1',
          question: '¿Abren el lunes?',
          reply: 'Sí, de 13:00 a 23:00.',
          proposal: null,
        },
      ],
    });

    const view = await service.execute(ACTOR, { text: '¿Y el martes?' });

    expect(sent[0].slice(0, 2)).toEqual([
      { role: 'user', content: '¿Abren el lunes?' },
      { role: 'assistant', content: 'Sí, de 13:00 a 23:00.' },
    ]);
    expect(view.remaining).toBe(0);
  });

  it('la negativa del modelo se cambia por un mensaje propio', async () => {
    const { service } = build([{ stop_reason: 'refusal', content: [] }]);

    const view = await service.execute(ACTOR, { text: 'Hola' });

    expect(view.exchange.reply).toBe(NO_ANSWER);
  });
});
