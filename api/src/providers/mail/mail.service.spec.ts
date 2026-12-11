import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

const mockSend = jest.fn();
const mockConstructor = jest.fn();

jest.mock('resend', () => ({
  Resend: class {
    emails = { send: mockSend };

    constructor(apiKey: string) {
      mockConstructor(apiKey);
    }
  },
}));

// El mock tiene que quedar declarado antes de cargar el servicio.
import { MailService } from './mail.service';

const MESSAGE = {
  to: 'cliente@example.com',
  subject: 'Tu reserva está confirmada',
  html: '<p>Hola</p>',
  text: 'Hola',
};

function build(env: Record<string, string> = {}): MailService {
  const config = {
    get: (key: string, fallback?: string): string | undefined =>
      env[key] ?? fallback,
  } as unknown as ConfigService;

  return new MailService(config);
}

describe('MailService', () => {
  // El servicio deja constancia de cada intento; aquí sólo ensuciaría la salida.
  beforeAll(() => {
    Logger.overrideLogger(false);
  });
  afterAll(() => {
    Logger.overrideLogger(true);
  });

  beforeEach(() => jest.clearAllMocks());

  it('sin clave no llama a Resend y avisa de que no salió', async () => {
    const mail = build();

    await expect(mail.send(MESSAGE)).resolves.toBe(false);
    expect(mockConstructor).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('envía con el remitente y el reply-to configurados', async () => {
    mockSend.mockResolvedValueOnce({ data: { id: 'email-1' }, error: null });
    const mail = build({
      RESEND_API_KEY: '  re_test_123  ',
      MAIL_FROM: 'Smart Calendar <citas@midominio.mx>',
      MAIL_REPLY_TO: 'hola@midominio.mx',
    });

    await expect(mail.send(MESSAGE)).resolves.toBe(true);
    // La clave se recorta: un espacio pegado al copiar invalidaría la cuenta.
    expect(mockConstructor).toHaveBeenCalledWith('re_test_123');
    expect(mockSend).toHaveBeenCalledWith({
      from: 'Smart Calendar <citas@midominio.mx>',
      to: MESSAGE.to,
      subject: MESSAGE.subject,
      html: MESSAGE.html,
      text: MESSAGE.text,
      replyTo: 'hola@midominio.mx',
    });
  });

  it('un rechazo de la API no cuenta como enviado', async () => {
    // Resend devuelve el error en la respuesta en vez de lanzarlo: darlo por
    // bueno marcaría como "recordatorio enviado" un correo que nunca salió.
    mockSend.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'invalid_from_address',
        message: 'Domain not verified',
        statusCode: 403,
      },
    });

    await expect(
      build({ RESEND_API_KEY: 're_test_123' }).send(MESSAGE),
    ).resolves.toBe(false);
  });

  it('un fallo de red tampoco tumba la operación que lo disparó', async () => {
    mockSend.mockRejectedValueOnce(new Error('ECONNRESET'));

    await expect(
      build({ RESEND_API_KEY: 're_test_123' }).send(MESSAGE),
    ).resolves.toBe(false);
  });
});
