import { Injectable } from '@nestjs/common';

import {
  calendarDayAt,
  minuteOfDayAt,
  wallClockAt,
} from '../../api/common/time';

/**
 * Fuente de tiempo inyectable: permite fijar "ahora" en las pruebas en vez
 * de depender del reloj real.
 *
 * Todo lo que compara contra fechas guardadas pasa por los métodos `*In`,
 * que traducen el instante real a la hora de pared del negocio con el mismo
 * convenio que las reservas (ver api/common/time).
 */
@Injectable()
export class ClockService {
  now(): Date {
    return new Date();
  }

  /** "Ahora" en la zona del negocio, codificado como las fechas guardadas. */
  wallClockIn(timeZone: string): Date {
    return wallClockAt(this.now(), timeZone);
  }

  /** Día de calendario (YYYY-MM-DD) que es "hoy" para el negocio. */
  currentDayIn(timeZone: string): string {
    return calendarDayAt(this.now(), timeZone);
  }

  /** Minutos transcurridos hoy en la zona del negocio. */
  currentMinuteOfDayIn(timeZone: string): number {
    return minuteOfDayAt(this.now(), timeZone);
  }
}
