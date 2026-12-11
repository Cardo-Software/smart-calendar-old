import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import type { Subscription } from 'rxjs';

import {
  loyaltyNews,
  seenOf,
  type LoyaltyCard,
  type LoyaltyNews,
} from '../../core/domain/loyalty/loyalty.models';
import { MeService } from '../me/me.service';
import { BusinessChangesService } from '../public/business-changes.service';
import { readLoyaltySeen, writeLoyaltySeen } from './loyalty-seen-storage';

/** Lo que dura marcada una tarjeta recién cambiada: lo que tarda su animación. */
const FRESH_MS = 2400;

/**
 * Tarjetas de sellos del cliente con sesión en el negocio. Las mantiene al
 * día con los avisos en vivo y, cuando el barbero marca una visita como
 * atendida, avisa al cliente: un sello nuevo sale como aviso y la tarjeta lo
 * estampa; una gratis ganada abre la celebración, esté en la pantalla que
 * esté del negocio.
 */
@Injectable({ providedIn: 'root' })
export class LoyaltyStore {
  private readonly api = inject(MeService);
  private readonly changes = inject(BusinessChangesService);
  private readonly messages = inject(MessageService);

  private readonly _cards = signal<LoyaltyCard[]>([]);
  private readonly _fresh = signal<Record<string, LoyaltyNews>>({});
  private readonly _celebration = signal<LoyaltyCard | null>(null);

  /** Una por servicio con promoción; vacío si el negocio no tiene. */
  readonly cards = this._cards.asReadonly();
  /** Tarjetas que acaban de cambiar, por servicio: las que se animan. */
  readonly fresh = this._fresh.asReadonly();
  /** La gratis recién ganada que se está celebrando. */
  readonly celebration = this._celebration.asReadonly();

  private clientId: string | null = null;
  private live: Subscription | null = null;
  private freshTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Empieza a seguir las tarjetas del cliente en este negocio. */
  watch(slug: string, clientId: string): void {
    if (this.clientId === clientId && this.live) {
      return;
    }

    this.stop();
    this.clientId = clientId;
    this.load();
    this.live = this.changes.changes(slug, 'bookings', 'services').subscribe(() => this.load());
  }

  /** Al cerrar sesión o salir del negocio. */
  stop(): void {
    this.live?.unsubscribe();
    this.live = null;
    this.clientId = null;
    this._cards.set([]);
    this._fresh.set({});
    this._celebration.set(null);
  }

  /** Vuelve a pedirlas; tras cancelar o reservar desde la página. */
  load(): void {
    const clientId = this.clientId;
    if (!clientId) return;

    this.api.loyalty().subscribe({
      next: (cards) => {
        if (this.clientId !== clientId) return;
        this.apply(clientId, cards);
      },
      error: () => undefined,
    });
  }

  dismissCelebration(): void {
    this._celebration.set(null);
  }

  private apply(clientId: string, cards: LoyaltyCard[]): void {
    const seen = readLoyaltySeen(clientId);
    const news = seen ? loyaltyNews(cards, seen) : [];

    this._cards.set(cards);
    writeLoyaltySeen(clientId, seenOf(cards));

    if (news.length === 0) {
      return;
    }

    this.markFresh(news);

    const reward = news.find((item) => item.newReward);

    if (reward) {
      this._celebration.set(reward.card);
      return;
    }

    for (const item of news) {
      const { card } = item;
      const missing = card.visitsRequired - card.stamps;

      this.messages.add({
        severity: 'success',
        summary: item.newStamps > 1 ? `¡${item.newStamps} sellos nuevos!` : '¡Nuevo sello!',
        detail: `${card.serviceName}: ${card.stamps} de ${card.visitsRequired}. ${
          missing === 1 ? 'Te falta 1 para la gratis.' : `Te faltan ${missing} para la gratis.`
        }`,
        icon: 'pi pi-check-circle',
        life: 5000,
      });
    }
  }

  private markFresh(news: LoyaltyNews[]): void {
    this._fresh.set(Object.fromEntries(news.map((item) => [item.card.serviceId, item])));

    if (this.freshTimer) clearTimeout(this.freshTimer);
    this.freshTimer = setTimeout(() => this._fresh.set({}), FRESH_MS);
  }
}
