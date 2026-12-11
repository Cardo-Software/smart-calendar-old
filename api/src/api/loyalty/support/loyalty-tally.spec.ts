import {
  BookingStatus,
  CancelledBy,
} from '../../../domain/smart_calendar/entities';
import { tallyLoyalty, type LoyaltyVisit } from './loyalty-tally';

const paid = (
  status: BookingStatus = BookingStatus.COMPLETED,
): LoyaltyVisit => ({ status, reward: false, cancelledBy: null });
const free = (
  status: BookingStatus,
  cancelledBy: CancelledBy | null = null,
): LoyaltyVisit => ({ status, reward: true, cancelledBy });
const cancelledByClient = () =>
  free(BookingStatus.CANCELLED, CancelledBy.CLIENT);
const cancelledByBusiness = () =>
  free(BookingStatus.CANCELLED, CancelledBy.BUSINESS);
const times = (count: number, visit: LoyaltyVisit) =>
  Array.from({ length: count }, () => visit);

describe('tallyLoyalty', () => {
  it('cuenta sellos sólo por visitas atendidas', () => {
    expect(
      tallyLoyalty(5, [
        ...times(3, paid()),
        paid(BookingStatus.CANCELLED),
        paid(BookingStatus.NO_SHOW),
        paid(BookingStatus.CONFIRMED),
      ]),
    ).toMatchObject({ stamps: 3, available: 0, held: 0 });
  });

  it('con 5 atendidas la siguiente es gratis', () => {
    expect(tallyLoyalty(5, times(5, paid()))).toMatchObject({
      stamps: 0,
      available: 1,
      held: 0,
      lastChance: false,
    });
  });

  it('la gratis reservada aparta su premio', () => {
    expect(
      tallyLoyalty(5, [...times(5, paid()), free(BookingStatus.CONFIRMED)]),
    ).toMatchObject({ stamps: 0, available: 0, held: 1 });
  });

  it('atendida la gratis, la tarjeta vuelve a empezar', () => {
    expect(
      tallyLoyalty(5, [
        ...times(5, paid()),
        free(BookingStatus.COMPLETED),
        ...times(2, paid()),
      ]),
    ).toMatchObject({ stamps: 2, available: 0, held: 0 });
  });

  it('una visita pagada de más no se pierde: sigue sumando', () => {
    expect(tallyLoyalty(5, times(11, paid()))).toMatchObject({
      stamps: 1,
      available: 2,
      held: 0,
    });
  });

  it('si el negocio sube las visitas tras regalar, no quita sellos de más', () => {
    expect(
      tallyLoyalty(8, [...times(6, paid()), free(BookingStatus.COMPLETED)]),
    ).toMatchObject({ stamps: 0, available: 0, held: 0 });
  });

  describe('dos oportunidades para la gratis', () => {
    it('a la primera cancelación del cliente le queda una oportunidad', () => {
      expect(
        tallyLoyalty(5, [...times(5, paid()), cancelledByClient()]),
      ).toMatchObject({ available: 1, lost: 0, lastChance: true });
    });

    it('a la primera vez que no llega también le queda una', () => {
      expect(
        tallyLoyalty(5, [...times(5, paid()), free(BookingStatus.NO_SHOW)]),
      ).toMatchObject({ available: 1, lost: 0, lastChance: true });
    });

    it('la segunda oportunidad reservada sigue avisando', () => {
      expect(
        tallyLoyalty(5, [
          ...times(5, paid()),
          cancelledByClient(),
          free(BookingStatus.CONFIRMED),
        ]),
      ).toMatchObject({ available: 0, held: 1, lastChance: true });
    });

    it('al fallar la segunda vez la pierde', () => {
      expect(
        tallyLoyalty(5, [
          ...times(5, paid()),
          cancelledByClient(),
          free(BookingStatus.NO_SHOW),
        ]),
      ).toMatchObject({ stamps: 0, available: 0, lost: 1, lastChance: false });
    });

    it('perdida la gratis, los sellos nuevos cuentan para la siguiente', () => {
      expect(
        tallyLoyalty(5, [
          ...times(5, paid()),
          cancelledByClient(),
          cancelledByClient(),
          ...times(3, paid()),
        ]),
      ).toMatchObject({ stamps: 3, available: 0, lost: 1 });
    });

    it('si cancela el negocio no le cuenta como fallo', () => {
      expect(
        tallyLoyalty(5, [
          ...times(5, paid()),
          cancelledByBusiness(),
          cancelledByBusiness(),
        ]),
      ).toMatchObject({ available: 1, lost: 0, lastChance: false });
    });

    it('atender la gratis borra el fallo anterior para la siguiente', () => {
      expect(
        tallyLoyalty(5, [
          ...times(5, paid()),
          cancelledByClient(),
          free(BookingStatus.COMPLETED),
          ...times(5, paid()),
          cancelledByClient(),
        ]),
      ).toMatchObject({ available: 1, lost: 0, lastChance: true });
    });
  });
});
