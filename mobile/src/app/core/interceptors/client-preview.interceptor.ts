import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { map, tap } from 'rxjs';

import { BusinessContextService } from '../services/business-context.service';
import { ClientPreviewSandbox } from '../services/client-preview-sandbox.service';
import { ClientPreviewService } from '../services/client-preview.service';

/**
 * En la vista de cliente del panel, lo del cliente con sesión —sus citas, su
 * ficha— no sale del teléfono: lo responde el cliente de ejemplo en memoria.
 * Con la sesión del dueño, el backend contestaría 403, y nada de lo que se
 * pruebe ahí tiene que llegar a su agenda.
 *
 * Va el primero: contesta sin pasar por los demás, y ya con el dato tal cual,
 * como lo deja unwrap.
 */
export const clientPreviewInterceptor: HttpInterceptorFn = (req, next) => {
  const sandbox = inject(ClientPreviewSandbox);

  if (
    !inject(BusinessContextService).isPreview() ||
    !sandbox.answers(req.url)
  ) {
    return next(req);
  }

  const clientPreview = inject(ClientPreviewService);

  return sandbox.handle(req).pipe(
    tap((reply) => {
      if (reply.notice) {
        clientPreview.explain(reply.notice);
      }
    }),
    map(
      (reply) =>
        new HttpResponse({ status: 200, url: req.url, body: reply.body }),
    ),
  );
};
