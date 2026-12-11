import { SetMetadata } from '@nestjs/common';

import type { BusinessChangeTopic } from '../../../providers/business-changes';

export const NOTIFY_CLIENTS_KEY = 'businessChanges:topic';

/**
 * Tras una respuesta exitosa, avisa a los clientes que miran el negocio del
 * actor de que `topic` cambió, para que su pantalla se refresque sola.
 *
 * Las reservas no lo usan: las avisa `BookingWriter`, por donde pasan todas,
 * también las que cambia el cliente desde el enlace del correo.
 */
export const NotifyClients = (topic: BusinessChangeTopic) =>
  SetMetadata(NOTIFY_CLIENTS_KEY, topic);
