import { ValidationError } from '@nestjs/common';

import { ErrorCode, ValidationException } from '../exceptions';

/** Un campo inválido, tal como lo consume el formulario del frontend. */
export interface FieldError {
  key: string;
  message: string;
}

function collect(
  errors: readonly ValidationError[],
  parentPath: string,
  accumulator: FieldError[],
): void {
  for (const error of errors) {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    if (error.constraints) {
      for (const message of Object.values(error.constraints)) {
        accumulator.push({ key: path, message });
      }
    }

    if (error.children?.length) {
      collect(error.children, path, accumulator);
    }
  }
}

/**
 * Aplana los errores de class-validator en `parameters.fields: [{key,
 * message}]`, para que ValidationPipe produzca una ServerException y no un
 * HttpException crudo.
 */
export function validationExceptionFactory(
  errors: ValidationError[],
): ValidationException {
  const fields: FieldError[] = [];
  collect(errors, '', fields);

  return new ValidationException(
    ErrorCode.VALIDATION_FAILED,
    'Los datos enviados no son válidos.',
    { fields },
  );
}
