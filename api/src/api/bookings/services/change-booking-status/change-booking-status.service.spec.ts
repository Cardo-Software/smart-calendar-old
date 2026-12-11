import { BOOKING } from '../../../../testing/fixtures';
import type { BookingMailNotifier } from '../../support/booking-mail.notifier';
import type { BookingWriter } from '../../support/booking-writer';
import type { OwnerMailNotifier } from '../../support/owner-mail.notifier';
import { ChangeBookingStatusService } from './change-booking-status.service';

function build() {
  const writer = {
    transition: jest.fn(
      async (_scope: unknown, _id: string, _from: unknown, next: string) => ({
        ...BOOKING,
        status: next,
      }),
    ),
  } as unknown as BookingWriter;
  const mailNotifier = {
    notify: jest.fn(async () => true),
  } as unknown as BookingMailNotifier;

  const ownerNotifier = {
    notify: jest.fn(async () => undefined),
  } as unknown as OwnerMailNotifier;

  return {
    service: new ChangeBookingStatusService(
      writer,
      mailNotifier,
      ownerNotifier,
    ),
    writer,
    mailNotifier,
    ownerNotifier,
  };
}

const scope = { businessId: 'biz-1' };

describe('ChangeBookingStatusService', () => {
  it('confirmar sólo desde PENDING y avisa por correo', async () => {
    const { service, writer, mailNotifier } = build();

    const view = await service.execute(scope, 'bk-1', 'confirm');

    expect(writer.transition).toHaveBeenCalledWith(
      scope,
      'bk-1',
      ['PENDING'],
      'CONFIRMED',
    );
    expect(view.status).toBe('CONFIRMED');
    expect(mailNotifier.notify).toHaveBeenCalledWith(
      'CONFIRMED',
      view,
      'biz-1',
    );
  });

  it('lo que hace el negocio no se le avisa al dueño', async () => {
    const { service, ownerNotifier } = build();

    await service.execute(scope, 'bk-1', 'cancel');

    expect(ownerNotifier.notify).not.toHaveBeenCalled();
  });

  it.each([
    ['confirm', 'CLIENT_CONFIRMED'],
    ['cancel', 'CLIENT_CANCELLED'],
  ] as const)(
    'si el cliente hace %s, el dueño recibe un correo',
    async (action, event) => {
      const { service, ownerNotifier, mailNotifier } = build();
      const clientScope = { businessId: 'biz-1', clientId: 'cli-1' };

      const view = await service.execute(clientScope, 'bk-1', action);

      expect(ownerNotifier.notify).toHaveBeenCalledWith(event, view, 'biz-1');
      // Y el cliente recibe su propio acuse.
      expect(mailNotifier.notify).toHaveBeenCalled();
    },
  );

  it('cancelar desde PENDING o CONFIRMED y avisa por correo', async () => {
    const { service, writer, mailNotifier } = build();

    await service.execute(scope, 'bk-1', 'cancel');

    expect(writer.transition).toHaveBeenCalledWith(
      scope,
      'bk-1',
      ['PENDING', 'CONFIRMED'],
      'CANCELLED',
    );
    expect(mailNotifier.notify).toHaveBeenCalledWith(
      'CANCELLED',
      expect.anything(),
      'biz-1',
    );
  });

  it.each([
    ['complete', 'COMPLETED'],
    ['no-show', 'NO_SHOW'],
  ] as const)('%s sólo desde CONFIRMED y sin correo', async (action, next) => {
    const { service, writer, mailNotifier } = build();

    await service.execute(scope, 'bk-1', action);

    expect(writer.transition).toHaveBeenCalledWith(
      scope,
      'bk-1',
      ['CONFIRMED'],
      next,
    );
    expect(mailNotifier.notify).not.toHaveBeenCalled();
  });

  it('propaga el alcance del cliente para que una reserva ajena sea 404', async () => {
    const { service, writer } = build();
    const clientScope = { businessId: 'biz-1', clientId: 'cli-1' };

    await service.execute(clientScope, 'bk-1', 'cancel');

    expect(writer.transition).toHaveBeenCalledWith(
      clientScope,
      'bk-1',
      expect.anything(),
      'CANCELLED',
    );
  });
});
