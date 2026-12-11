import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import type { PortfolioItem } from '../../../../core/domain/resources/resources.models';
import { PublicBusinessService } from '../../../../data/public/public-business.service';
import { PublicBusinessStore } from '../../../../data/public/public-business.store';
import { AvatarInitials, EmptyState, Skeleton } from '../../../shared/atoms';

/** Ficha pública de un recurso con su portafolio antes/después. */
@Component({
  selector: 'app-public-resource-detail',
  imports: [RouterLink, ButtonModule, AvatarInitials, EmptyState, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.business(); as business) {
      @if (resource(); as resource) {
        <div class="flex flex-col gap-6">
          <a [routerLink]="['/n', slug()]" class="text-ink-300 text-sm no-underline hover:underline"
            ><i class="pi pi-arrow-left mr-1"></i>{{ business.name }}</a
          >

          <section
            class="sc-card flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left"
          >
            <app-avatar [name]="resource.name" [photo]="resource.photo" size="xl" />
            <div class="min-w-0 flex-1">
              <p class="sc-eyebrow text-primary">
                {{ store.vertical()?.resourceOne }}
              </p>
              <h1 class="text-ink-500 text-2xl font-bold">{{ resource.name }}</h1>
              @if (resource.description) {
                <p class="text-ink-300 text-sm">{{ resource.description }}</p>
              }
            </div>
            <p-button label="Reservar" icon="pi pi-calendar-plus" (onClick)="book()" />
          </section>

          <section class="sc-card p-5 md:p-6">
            <h2 class="text-ink-500 mb-4 text-lg font-bold">Trabajos recientes</h2>
            @if (loading()) {
              <app-skeleton [count]="2" height="12rem" />
            } @else if (items().length === 0) {
              <p class="sc-well text-ink-300 px-4 py-8 text-center text-sm">
                Todavía no hay fotos de trabajos.
              </p>
            } @else {
              <div class="sc-enter grid grid-cols-1 gap-4 sm:grid-cols-2">
                @for (item of items(); track item.id) {
                  <figure class="border-line overflow-hidden rounded-xl border">
                    <div class="grid grid-cols-2">
                      <div class="relative">
                        <img
                          [src]="item.beforePhoto"
                          alt=""
                          class="aspect-square w-full object-cover"
                        /><span
                          class="bg-ink-500/80 absolute top-2 left-2 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold text-white"
                          >Antes</span
                        >
                      </div>
                      <div class="relative">
                        <img
                          [src]="item.afterPhoto"
                          alt=""
                          class="aspect-square w-full object-cover"
                        /><span
                          class="bg-primary/90 absolute top-2 left-2 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold text-white"
                          >Después</span
                        >
                      </div>
                    </div>
                  </figure>
                }
              </div>
            }
          </section>
        </div>
      } @else if (!store.loading()) {
        <app-empty-state icon="pi pi-search" title="El recurso no existe.">
          <p-button label="Volver" [outlined]="true" [routerLink]="['/n', slug()]" />
        </app-empty-state>
      }
    } @else if (store.error()) {
      <app-empty-state icon="pi pi-search" title="No encontramos ese negocio">
        <p-button label="Volver" [outlined]="true" routerLink="/" />
      </app-empty-state>
    } @else {
      <app-skeleton [count]="2" height="10rem" />
    }
  `,
})
export class PublicResourceDetailPage {
  readonly slug = input.required<string>();
  readonly resourceId = input.required<string>();

  private readonly api = inject(PublicBusinessService);
  private readonly router = inject(Router);
  protected readonly store = inject(PublicBusinessStore);

  protected readonly items = signal<PortfolioItem[]>([]);
  protected readonly loading = signal(true);

  protected readonly resource = computed(
    () =>
      this.store.business()?.resources.find((resource) => resource.id === this.resourceId()) ??
      null,
  );

  constructor() {
    effect(() => {
      const slug = this.slug();
      const id = this.resourceId();
      untracked(() => {
        this.loading.set(true);
        this.api.portfolio(slug, id).subscribe({
          next: (items) => {
            this.items.set(items);
            this.loading.set(false);
          },
          error: () => this.loading.set(false),
        });
      });
    });
  }

  protected book(): void {
    void this.router.navigate(['/n', this.slug()], {
      queryParams: { recurso: this.resourceId() },
      fragment: 'booking-section',
    });
  }
}
