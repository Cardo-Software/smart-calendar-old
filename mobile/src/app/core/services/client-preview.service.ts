import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';

import type { AuthenticatedProfile } from '../../api/auth.types';
import type { PendingBookingDraft } from '../booking/pending-booking-draft';
import {
  BusinessContextService,
  CLIENT_PREVIEW_URL,
} from './business-context.service';
import { ClientPreviewSandbox } from './client-preview-sandbox.service';
import { SessionService } from './session.service';

/** A dónde vuelve quien sale de la vista sin saber de dónde entró. */
const ADMIN_HOME_URL = '/admin/inicio';

/**
 * La vista de cliente del panel: el dueño recorre su negocio tal como lo ve un
 * cliente —el escaparate y la reserva, con sus datos de verdad— sin salir del
 * panel, y vuelve con un toque a la pantalla desde la que entró.
 *
 * Empieza como la ve quien abre el enlace, sin sesión. Donde un cliente
 * iniciaría sesión, aquí se entra como un cliente de ejemplo, y se ven sus
 * pestañas —inicio, citas, perfil— con citas de ejemplo que responde
 * `ClientPreviewSandbox` en memoria.
 *
 * Es una vista para mirar, así que nada llega al servidor ni a la agenda. No
 * se calla por eso: lo que no se hace de verdad lo explica, en vez de no
 * responder.
 */
@Injectable({ providedIn: 'root' })
export class ClientPreviewService {
  private readonly router = inject(Router);
  private readonly nav = inject(NavController);
  private readonly session = inject(SessionService);
  private readonly businessContext = inject(BusinessContextService);
  private readonly sandbox = inject(ClientPreviewSandbox);

  private readonly noticeSignal = signal<string | null>(null);

  private returnUrl = ADMIN_HOME_URL;

  /** La cita a medias con la que se entró desde la hoja de la reserva. */
  private draft: PendingBookingDraft | null = null;

  /** Estamos en la vista de cliente. */
  readonly isActive = this.businessContext.isPreview;

  /** En la vista, el dueño entró como el cliente de ejemplo. */
  readonly isSignedIn = computed(
    () => this.isActive() && this.businessContext.isClientHere(),
  );

  /**
   * Quién tiene la sesión para las pantallas del cliente. Fuera de la vista,
   * la sesión de verdad; dentro, el cliente de ejemplo —con el nombre que le
   * hayan puesto en Perfil—, o nadie si todavía no entró. Nunca el dueño: su
   * sesión sigue abierta debajo, pero no es la de un cliente.
   */
  readonly user = computed<AuthenticatedProfile | null>(() => {
    if (!this.isActive()) {
      return this.session.user();
    }

    if (!this.isSignedIn()) {
      return null;
    }

    const { id, name, email } = this.sandbox.profile();

    return { id, kind: 'CLIENT', role: 'CLIENT', name, email };
  });

  /** Lo que acaba de pasar en lugar de lo que haría un cliente. */
  readonly notice = this.noticeSignal.asReadonly();

  /** Abre la vista y apunta la pantalla del panel a la que hay que volver. */
  open(): void {
    // Sin la consulta: volver a `?bienvenida=1` repetiría el saludo del alta.
    this.returnUrl = this.router.url.split(/[?#]/)[0] || ADMIN_HOME_URL;
    void this.router.navigateByUrl(CLIENT_PREVIEW_URL);
  }

  /**
   * De vuelta al panel, a la pantalla desde la que se entró, y con lo hecho
   * en la vista olvidado. Con `navigateBack` la vista sale por donde entró,
   * deslizándose hacia la derecha, en vez de apilarse otra pantalla encima.
   */
  exit(): void {
    this.noticeSignal.set(null);
    this.draft = null;
    this.sandbox.reset();
    void this.nav.navigateBack(this.returnUrl);
  }

  /**
   * Entra como el cliente de ejemplo. Con `draft`, la cita que se estaba
   * reservando, que la reserva retoma como la retoma un cliente de verdad al
   * volver de crear su cuenta.
   */
  signIn(draft: PendingBookingDraft | null = null): void {
    this.draft = draft;
    this.businessContext.setPreviewSignedIn(true);
    this.explain('Entraste como un cliente de ejemplo.');
  }

  /** Sale el cliente de ejemplo; el dueño sigue en su panel, como estaba. */
  signOut(): void {
    this.draft = null;
    this.businessContext.setPreviewSignedIn(false);
  }

  /** La cita a medias, una sola vez: quien la toma la retoma. */
  takeDraft(): PendingBookingDraft | null {
    const draft = this.draft;
    this.draft = null;

    return draft;
  }

  /** Cuenta, debajo de la barra de la vista, lo que acaba de pasar. */
  explain(message: string): void {
    this.noticeSignal.set(message);
  }

  /**
   * En la vista de cliente, explica lo que habría pasado y devuelve `true`
   * para que quien llama no lo haga. Fuera de ella no hace nada.
   */
  intercepts(message: string): boolean {
    if (!this.isActive()) {
      return false;
    }

    this.explain(message);
    return true;
  }

  dismissNotice(): void {
    this.noticeSignal.set(null);
  }
}
