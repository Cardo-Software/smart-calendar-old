import { bookingSteps } from './booking-steps';

const BASE = { asksPartySize: false, lockedResourceId: null, lockedServiceId: null };

describe('bookingSteps', () => {
  it('una reserva normal pregunta servicio, recurso, día/hora y confirma', () => {
    expect(bookingSteps(BASE)).toEqual(['service', 'resource', 'datetime', 'confirm']);
  });

  it('en restaurantes los comensales van primero: filtran las mesas', () => {
    expect(bookingSteps({ ...BASE, asksPartySize: true })).toEqual([
      'party',
      'service',
      'resource',
      'datetime',
      'confirm',
    ]);
  });

  it('con el recurso fijado (ficha de un profesional) se salta su paso', () => {
    expect(bookingSteps({ ...BASE, lockedResourceId: 'res-1' })).toEqual([
      'service',
      'datetime',
      'confirm',
    ]);
  });

  it('con el servicio fijado se salta su paso y pregunta con quién', () => {
    expect(bookingSteps({ ...BASE, lockedServiceId: 'svc-1' })).toEqual([
      'resource',
      'datetime',
      'confirm',
    ]);
  });

  it('reagendar sólo cambia el horario: quedan día/hora y confirmar', () => {
    expect(bookingSteps({ ...BASE, lockedResourceId: 'res-1', lockedServiceId: 'svc-1' })).toEqual([
      'datetime',
      'confirm',
    ]);
  });

  it('con un solo servicio posible no lo pregunta', () => {
    expect(bookingSteps({ ...BASE, singleService: true })).toEqual([
      'resource',
      'datetime',
      'confirm',
    ]);
  });

  it('restaurante de un solo servicio con la mesa elegida en su tarjeta: comensales y horario', () => {
    expect(
      bookingSteps({
        ...BASE,
        asksPartySize: true,
        singleService: true,
        lockedResourceId: 'mesa-2',
      }),
    ).toEqual(['party', 'datetime', 'confirm']);
  });

  it('restaurante con plano: primero día y hora, después la mesa sobre el plano', () => {
    expect(
      bookingSteps({ ...BASE, asksPartySize: true, singleService: true, floorPlan: true }),
    ).toEqual(['party', 'datetime', 'table', 'confirm']);
  });

  it('con plano pero la mesa ya fijada por su tarjeta, no hay plano que mostrar', () => {
    expect(
      bookingSteps({ ...BASE, asksPartySize: true, floorPlan: true, lockedResourceId: 'mesa-2' }),
    ).toEqual(['party', 'service', 'datetime', 'confirm']);
  });
});
