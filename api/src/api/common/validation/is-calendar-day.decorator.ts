import { ValidationOptions, registerDecorator } from 'class-validator';

import { isCalendarDay } from '../time';

/**
 * Valida una fecha YYYY-MM-DD que además exista en el calendario.
 *
 * Con un simple @Matches, "2026-02-30" pasaría el DTO y reventaría más
 * adentro como error 500 en vez de como un 400 con el campo señalado.
 */
export function IsCalendarDay(options?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'isCalendarDay',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown): boolean => isCalendarDay(value),
        defaultMessage: (): string =>
          `${propertyName} must be an existing date in YYYY-MM-DD format`,
      },
    });
  };
}
