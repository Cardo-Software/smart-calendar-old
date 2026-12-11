import { availableStartMinutes, freeIntervals } from './slot-calculator';

const at = (hours: number, minutes = 0): number => hours * 60 + minutes;
const span = (from: number, to: number) => ({
  startMinute: from,
  endMinute: to,
});

describe('freeIntervals', () => {
  it('devuelve la ventana entera cuando no hay nada ocupado', () => {
    expect(freeIntervals([span(at(9), at(14))], [])).toEqual([
      span(at(9), at(14)),
    ]);
  });

  it('parte la ventana alrededor de una cita', () => {
    expect(
      freeIntervals([span(at(9), at(14))], [span(at(10), at(11))]),
    ).toEqual([span(at(9), at(10)), span(at(11), at(14))]);
  });

  it('funde citas contiguas o solapadas', () => {
    expect(
      freeIntervals(
        [span(at(9), at(14))],
        [span(at(10), at(11)), span(at(10, 30), at(12))],
      ),
    ).toEqual([span(at(9), at(10)), span(at(12), at(14))]);
  });

  it('descarta la ventana si está completamente ocupada', () => {
    expect(freeIntervals([span(at(9), at(14))], [span(at(8), at(15))])).toEqual(
      [],
    );
  });

  it('ignora citas fuera de la ventana', () => {
    expect(
      freeIntervals([span(at(9), at(14))], [span(at(15), at(16))]),
    ).toEqual([span(at(9), at(14))]);
  });

  it('recorta una cita que desborda por el inicio', () => {
    expect(freeIntervals([span(at(9), at(14))], [span(at(8), at(10))])).toEqual(
      [span(at(10), at(14))],
    );
  });

  it('trata cada tramo del turno partido por separado', () => {
    expect(
      freeIntervals(
        [span(at(9), at(14)), span(at(16), at(20))],
        [span(at(17), at(18))],
      ),
    ).toEqual([
      span(at(9), at(14)),
      span(at(16), at(17)),
      span(at(18), at(20)),
    ]);
  });
});

describe('availableStartMinutes', () => {
  it('avanza según la duración del servicio, no en bloques fijos', () => {
    // 09:00-11:15 con servicio de 45 min: 09:00, 09:45 y 10:30 (acaba 11:15).
    expect(availableStartMinutes([span(at(9), at(11, 15))], [], 45)).toEqual([
      at(9),
      at(9, 45),
      at(10, 30),
    ]);
  });

  it('no ofrece una hora cuyo servicio terminaría tras el cierre', () => {
    // La misma ventana un cuarto de hora más corta pierde la última opción.
    expect(availableStartMinutes([span(at(9), at(11))], [], 45)).toEqual([
      at(9),
      at(9, 45),
    ]);
  });

  it('descarta el hueco final si el servicio no cabe', () => {
    // 09:00-10:00 con servicio de 45 min: sólo cabe uno.
    expect(availableStartMinutes([span(at(9), at(10))], [], 45)).toEqual([
      at(9),
    ]);
  });

  it('reanuda justo al terminar la cita, sin desperdiciar el hueco', () => {
    const starts = availableStartMinutes(
      [span(at(9), at(12))],
      [span(at(9), at(9, 45))],
      30,
    );

    expect(starts).toEqual([at(9, 45), at(10, 15), at(10, 45), at(11, 15)]);
  });

  it('devuelve vacío si el servicio no cabe en ningún hueco', () => {
    expect(availableStartMinutes([span(at(9), at(10))], [], 90)).toEqual([]);
  });

  it('devuelve vacío sin horario configurado', () => {
    expect(availableStartMinutes([], [], 30)).toEqual([]);
  });

  it('descarta las horas ya pasadas de hoy', () => {
    const starts = availableStartMinutes([span(at(9), at(12))], [], 60, at(10));

    expect(starts).toEqual([at(10), at(11)]);
  });

  it('devuelve las horas ordenadas aunque el turno llegue desordenado', () => {
    const starts = availableStartMinutes(
      [span(at(16), at(17)), span(at(9), at(10))],
      [],
      60,
    );

    expect(starts).toEqual([at(9), at(16)]);
  });

  it('rechaza una duración no positiva', () => {
    expect(() => availableStartMinutes([span(at(9), at(10))], [], 0)).toThrow(
      /Duración inválida/,
    );
  });
});
