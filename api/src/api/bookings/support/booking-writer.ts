import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  In,
  LessThan,
  MoreThan,
  MoreThanOrEqual,
  Not,
} from 'typeorm';

import {
  ACTIVE_BOOKING_STATUSES,
  BookingEntity,
  BookingStatus,
  CancelledBy,
  ResourceEntity,
} from '../../../domain/smart_calendar/entities';
import { BusinessChangesService } from '../../../providers/business-changes';
import { ClockService } from '../../../providers/clock';
import {
  ErrorCode,
  InternalException,
  ResourceConflictException,
  ResourceNotFoundException,
} from '../../common/exceptions';
import {
  assertClientCanBook,
  assertClientCanCancel,
  cancellationWindowStart,
} from './client-booking-policy';
import { settleLoyalty } from '../../loyalty/support/loyalty-ledger';
import type { BookingView } from '../dto/booking.view';
import type { BookingScope } from './booking-scope';
import { findBookingView } from './booking-select';
import { assertTransitionAllowed } from './booking-transitions';

export interface CreateBookingInput {
  businessId: string;
  clientId: string;
  resourceId: string;
  serviceId: string;
  startsAt: Date;
  endsAt: Date;
  partySize: number | null;
  notes: string | null;
  /**
   * Presente cuando reserva el propio cliente: aplica el tope de reservas
   * activas. `now` es la hora de pared del negocio, como `starts_at`.
   */
  clientLimits?: { now: Date };
}

export interface TransitionOptions {
  /** Quién cancela; si falta se deduce del alcance (cliente o mostrador). */
  cancelledBy?: CancelledBy;
}

export interface RescheduleInput {
  startsAt: Date;
  endsAt: Date;
  /** Reasignación opcional: el solape se busca en la agenda de destino. */
  resourceId?: string;
  serviceId?: string;
}

/**
 * Escrituras sobre `booking`. Todas van en UNA transacción que bloquea la
 * fila del recurso (`FOR UPDATE`): dos reservas simultáneas del mismo hueco
 * se serializan y la segunda ve la primera al comprobar el solape.
 *
 * Es la última línea de defensa: los casos de uso ya comprobaron la
 * disponibilidad, pero entre esa consulta y la escritura puede colarse otra
 * reserva.
 *
 * Como todas las reservas pasan por aquí —las del mostrador, las del cliente y
 * las del enlace del correo—, aquí se avisa a los clientes conectados de que
 * las horas libres cambiaron.
 */
@Injectable()
export class BookingWriter {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: ClockService,
    private readonly changes: BusinessChangesService,
  ) {}

  async create(input: CreateBookingInput): Promise<BookingView> {
    const write = this.dataSource.transaction(async (manager) => {
      await this.lockResource(manager, input.resourceId);

      if (input.clientLimits) {
        assertClientCanBook(
          await this.countActiveBookings(
            manager,
            input.clientId,
            input.clientLimits.now,
          ),
        );
      }

      await this.assertFree(
        manager,
        input.resourceId,
        input.startsAt,
        input.endsAt,
      );

      const saved = await manager.save(
        manager.create(BookingEntity, {
          business_id: input.businessId,
          resource_id: input.resourceId,
          service_id: input.serviceId,
          client_id: input.clientId,
          starts_at: input.startsAt,
          ends_at: input.endsAt,
          status: BookingStatus.PENDING,
          party_size: input.partySize,
          notes: input.notes,
          loyalty_reward: false,
          reminder_sent_at: null,
          cancelled_at: null,
          cancelled_by: null,
        }),
      );

      // Si la tarjeta del cliente tiene una gratis ganada, ésta es la gratis.
      await settleLoyalty(
        manager,
        input.clientId,
        input.serviceId,
        this.clock.now(),
      );

      return this.viewOf(manager, input.businessId, saved.id);
    });

    return this.notifying(input.businessId, write);
  }

  /** Cambia el estado si el actual lo permite. */
  async transition(
    scope: BookingScope,
    bookingId: string,
    allowedFrom: readonly BookingStatus[],
    next: BookingStatus,
    options: TransitionOptions = {},
  ): Promise<BookingView> {
    const write = this.dataSource.transaction(async (manager) => {
      const booking = await this.findScoped(manager, scope, bookingId);
      assertTransitionAllowed(bookingId, booking.status, allowedFrom);

      if (next === BookingStatus.CANCELLED) {
        const cancelledBy =
          options.cancelledBy ??
          (scope.clientId ? CancelledBy.CLIENT : CancelledBy.BUSINESS);
        const now = this.clock.now();

        if (cancelledBy === CancelledBy.CLIENT) {
          assertClientCanCancel(
            await this.countClientCancellations(
              manager,
              booking.client_id,
              cancellationWindowStart(now),
            ),
          );
        }

        booking.cancelled_at = now;
        booking.cancelled_by = cancelledBy;
      }

      booking.status = next;
      await manager.save(booking);

      // Atender una visita puede ganar la gratis; cancelar la gratis la
      // libera. En ambos casos pasa a la siguiente cita del cliente.
      await settleLoyalty(
        manager,
        booking.client_id,
        booking.service_id,
        this.clock.now(),
      );

      return this.viewOf(manager, scope.businessId, bookingId);
    });

    return this.notifying(scope.businessId, write);
  }

  /** Mueve el horario (y opcionalmente recurso/servicio) sin tocar el estado. */
  async reschedule(
    scope: BookingScope,
    bookingId: string,
    allowedFrom: readonly BookingStatus[],
    input: RescheduleInput,
  ): Promise<BookingView> {
    const write = this.dataSource.transaction(async (manager) => {
      const booking = await this.findScoped(manager, scope, bookingId);
      assertTransitionAllowed(bookingId, booking.status, allowedFrom);

      const resourceId = input.resourceId ?? booking.resource_id;
      await this.lockResource(manager, resourceId);
      await this.assertFree(
        manager,
        resourceId,
        input.startsAt,
        input.endsAt,
        bookingId,
      );

      const previousServiceId = booking.service_id;

      booking.resource_id = resourceId;
      booking.service_id = input.serviceId ?? booking.service_id;
      booking.starts_at = input.startsAt;
      booking.ends_at = input.endsAt;
      // Un horario nuevo merece su propio recordatorio.
      booking.reminder_sent_at = null;

      // La gratis de un servicio no se lleva a otro: vuelve a su tarjeta.
      if (booking.service_id !== previousServiceId) {
        booking.loyalty_reward = false;
      }

      await manager.save(booking);

      const now = this.clock.now();
      await settleLoyalty(manager, booking.client_id, booking.service_id, now);

      if (booking.service_id !== previousServiceId) {
        await settleLoyalty(manager, booking.client_id, previousServiceId, now);
      }

      return this.viewOf(manager, scope.businessId, bookingId);
    });

    return this.notifying(scope.businessId, write);
  }

  /**
   * Avisa cuando la transacción ya se confirmó, no antes: el cliente que
   * refresca tiene que encontrarse el cambio. Si falló, no hay nada que avisar.
   */
  private async notifying(
    businessId: string,
    write: Promise<BookingView>,
  ): Promise<BookingView> {
    const view = await write;
    this.changes.publish(businessId, 'bookings');

    return view;
  }

  /** Reserva dentro del alcance del actor, o 404. */
  async findScoped(
    manager: EntityManager,
    scope: BookingScope,
    bookingId: string,
  ): Promise<BookingEntity> {
    const booking = await manager.findOne(BookingEntity, {
      where: {
        id: bookingId,
        business_id: scope.businessId,
        ...(scope.clientId ? { client_id: scope.clientId } : {}),
      },
    });

    if (!booking) {
      throw new ResourceNotFoundException(
        ErrorCode.BOOKING_NOT_FOUND,
        'La reserva no existe.',
        { bookingId },
      );
    }

    return booking;
  }

  /** Reservas del cliente que siguen vivas (no han terminado ni se cerraron). */
  private countActiveBookings(
    manager: EntityManager,
    clientId: string,
    now: Date,
  ): Promise<number> {
    return manager.count(BookingEntity, {
      where: {
        client_id: clientId,
        status: In([...ACTIVE_BOOKING_STATUSES]),
        ends_at: MoreThan(now),
      },
    });
  }

  /** Cancelaciones hechas por el propio cliente desde `since`. */
  private countClientCancellations(
    manager: EntityManager,
    clientId: string,
    since: Date,
  ): Promise<number> {
    return manager.count(BookingEntity, {
      where: {
        client_id: clientId,
        cancelled_by: CancelledBy.CLIENT,
        cancelled_at: MoreThanOrEqual(since),
      },
    });
  }

  private async lockResource(
    manager: EntityManager,
    resourceId: string,
  ): Promise<void> {
    await manager.findOne(ResourceEntity, {
      where: { id: resourceId },
      select: ['id'],
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Dos tramos se solapan si cada uno empieza antes de que acabe el otro;
   *  los extremos que sólo se tocan no cuentan. */
  private async assertFree(
    manager: EntityManager,
    resourceId: string,
    startsAt: Date,
    endsAt: Date,
    excludeBookingId?: string,
  ): Promise<void> {
    const clash = await manager.exists(BookingEntity, {
      where: {
        resource_id: resourceId,
        status: In([...ACTIVE_BOOKING_STATUSES]),
        starts_at: LessThan(endsAt),
        ends_at: MoreThan(startsAt),
        ...(excludeBookingId ? { id: Not(excludeBookingId) } : {}),
      },
    });

    if (clash) {
      throw new ResourceConflictException(
        ErrorCode.BOOKING_OVERLAP,
        'Ese horario acaba de ocuparse. Elige otro.',
        { resourceId },
      );
    }
  }

  private async viewOf(
    manager: EntityManager,
    businessId: string,
    bookingId: string,
  ): Promise<BookingView> {
    const view = await findBookingView(manager, businessId, bookingId);

    if (!view) {
      // Acabamos de escribirla en esta misma transacción: si no está, algo
      // muy raro pasó con la BD.
      throw new InternalException(
        ErrorCode.DATABASE_ERROR,
        'Ocurrió un error inesperado. Inténtalo de nuevo.',
        { bookingId },
      );
    }

    return view;
  }
}
