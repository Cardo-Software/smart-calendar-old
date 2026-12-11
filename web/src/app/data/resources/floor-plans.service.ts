import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { withLines } from '../../core/domain/resources/floor-plan';
import type {
  AssistantReply,
  AssistantRequest,
} from '../../core/domain/resources/floor-plan-assistant';
import type { FloorPlan, FloorPlanPayload } from '../../core/domain/resources/floor-plans.models';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class FloorPlansService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/floor-plans`;

  /**
   * GET /floor-plans — el lienzo `main` y uno por zona, con todas sus mesas.
   * Las paredes y ventanas de antes llegan ya como líneas: se guardan así la
   * próxima vez que el dueño guarde.
   */
  list(): Observable<FloorPlan[]> {
    return this.http.get<FloorPlan[]>(this.base).pipe(map((plans) => plans.map(withLines)));
  }

  /** Nombre del plano: el del principal (null = por defecto) o el de su zona. */
  rename(planId: string, name: string | null): Observable<FloorPlan> {
    return this.http.patch<FloorPlan>(
      `${this.base}/${encodeURIComponent(planId)}`,
      { name },
      { context: localErrorContext() },
    );
  }

  /** Reescribe el lienzo completo; las mesas que no van quedan sin colocar. */
  save(planId: string, payload: FloorPlanPayload): Observable<FloorPlan> {
    return this.http
      .put<FloorPlan>(`${this.base}/${encodeURIComponent(planId)}`, payload, {
        context: localErrorContext(),
      })
      .pipe(map(withLines));
  }

  /**
   * Un turno del asistente que diseña el plano (Claude). Puede tardar varios
   * segundos; responde una pregunta o un plano que no se guarda solo.
   */
  ask(planId: string, request: AssistantRequest): Observable<AssistantReply> {
    return this.http.post<AssistantReply>(
      `${this.base}/${encodeURIComponent(planId)}/assistant`,
      request,
      { context: localErrorContext() },
    );
  }
}
