import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { DrawerModule } from 'primeng/drawer';
import { filter } from 'rxjs';

import { resourceLabel } from '../../../core/domain/business/vertical.presets';
import { AuthStore } from '../../../data/auth/auth.store';
import { AvatarInitials, BrandLogo } from '../atoms';
import { ROLE_LABELS } from '../../../common/labels';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  ownerOnly?: boolean;
}

/**
 * Marco del panel del negocio: sidebar blanca en escritorio y, en móvil, el
 * mismo contenido en un cajón que entra por la derecha. El vocabulario del
 * ítem "Recursos" sale del preset de la vertical (Barberos, Estilistas,
 * Mesas...).
 */
@Component({
  selector: 'app-admin-shell',
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DrawerModule,
    AvatarInitials,
    BrandLogo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-shell.html',
})
export class AdminShell {
  protected readonly roleLabels = ROLE_LABELS;
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly auth = inject(AuthStore);

  protected readonly mobileMenuOpen = signal(false);
  protected readonly now = signal(new Date());

  protected readonly items = computed<NavItem[]>(() => {
    const business = this.auth.business();
    const resourcesLabel = business ? resourceLabel(business.type, true) : 'Recursos';

    return [
      { label: 'Inicio', path: '/admin/inicio', icon: 'pi pi-home' },
      { label: 'Agenda', path: '/admin/agenda', icon: 'pi pi-calendar' },
      {
        label: resourcesLabel,
        path: '/admin/recursos',
        icon: this.auth.vertical()?.icon ?? 'pi pi-users',
      },
      { label: 'Servicios', path: '/admin/servicios', icon: 'pi pi-list-check' },
      { label: 'Clientes', path: '/admin/clientes', icon: 'pi pi-address-book' },
      { label: 'Analítica', path: '/admin/analitica', icon: 'pi pi-chart-bar' },
      { label: 'Mi negocio', path: '/admin/negocio', icon: 'pi pi-cog', ownerOnly: true },
    ].filter((item) => !item.ownerOnly || this.auth.isOwner());
  });

  /** Hora del negocio, no del navegador: el dueño puede estar en otra zona. */
  protected readonly clock = computed(() =>
    new Intl.DateTimeFormat('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: this.auth.business()?.timezone,
    }).format(this.now()),
  );

  constructor() {
    // Cierra el cajón al navegar: si no, tapa la pantalla nueva.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.mobileMenuOpen.set(false));

    const timer = setInterval(() => this.now.set(new Date()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  /** Se pide confirmación: el botón está junto a otros y es fácil tocarlo. */
  protected logout(): void {
    this.confirmation.confirm({
      header: 'Cerrar sesión',
      message: '¿Quieres cerrar tu sesión en el panel?',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Cerrar sesión',
      rejectLabel: 'Cancelar',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        this.auth.logout();
        void this.router.navigateByUrl('/');
      },
    });
  }
}
