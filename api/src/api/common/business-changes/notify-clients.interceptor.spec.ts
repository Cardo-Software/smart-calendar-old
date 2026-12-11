import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';

import type { BusinessChangesService } from '../../../providers/business-changes';
import { NotifyClientsInterceptor } from './notify-clients.interceptor';

function contextFor(
  topic: string | undefined,
  businessId = 'biz-1',
): ExecutionContext {
  const handler = () => undefined;

  if (topic) {
    Reflect.defineMetadata('businessChanges:topic', topic, handler);
  }

  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({
      getRequest: () => ({ actor: { businessId } }),
    }),
  } as unknown as ExecutionContext;
}

function build() {
  const changes = { publish: jest.fn() } as unknown as BusinessChangesService;

  return {
    interceptor: new NotifyClientsInterceptor(new Reflector(), changes),
    changes,
  };
}

describe('NotifyClientsInterceptor', () => {
  it('avisa del cambio al negocio del actor cuando todo fue bien', async () => {
    const { interceptor, changes } = build();
    const next: CallHandler = { handle: () => of({ id: 'svc-1' }) };

    await lastValueFrom(interceptor.intercept(contextFor('services'), next));

    expect(changes.publish).toHaveBeenCalledWith('biz-1', 'services');
  });

  it('si el caso de uso falla no avisa de nada', async () => {
    const { interceptor, changes } = build();
    const next: CallHandler = {
      handle: () => throwError(() => new Error('conflicto')),
    };

    await expect(
      lastValueFrom(interceptor.intercept(contextFor('services'), next)),
    ).rejects.toThrow('conflicto');
    expect(changes.publish).not.toHaveBeenCalled();
  });

  it('una ruta sin el decorador no avisa', async () => {
    const { interceptor, changes } = build();
    const next: CallHandler = { handle: () => of(null) };

    await lastValueFrom(interceptor.intercept(contextFor(undefined), next));

    expect(changes.publish).not.toHaveBeenCalled();
  });
});
