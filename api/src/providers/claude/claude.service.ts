import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Cliente de la API de Claude (Anthropic). Sin `ANTHROPIC_API_KEY` queda
 * apagado: las funciones con IA responden que no están disponibles en vez de
 * tumbar el arranque, como el correo sin clave de Resend.
 */
@Injectable()
export class ClaudeService {
  private readonly logger = new Logger(ClaudeService.name);
  readonly client: Anthropic | null;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('ANTHROPIC_API_KEY')?.trim();

    // Sin reintentos de más: el dueño espera la respuesta con la pantalla abierta.
    this.client = apiKey
      ? new Anthropic({ apiKey, maxRetries: 2, timeout: 120_000 })
      : null;

    if (!this.client) {
      this.logger.warn(
        'ANTHROPIC_API_KEY no configurada: los asistentes con IA quedan apagados.',
      );
    }
  }

  get available(): boolean {
    return this.client !== null;
  }
}
