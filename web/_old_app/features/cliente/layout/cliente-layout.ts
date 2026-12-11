import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  NavigationEnd,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';

import { AuthRepository } from '../../../domain/auth/auth.repository';
import { LogoutUseCase } from '../../../domain/auth/use-cases';
import { initials } from '../../shared/initials';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

/** Marco de navegación de toda pantalla de cliente: misma barra lateral que admin. */
@Component({
  selector: 'app-cliente-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cliente-layout.html',
})
export class ClienteLayout {
  private readonly logoutUseCase = inject(LogoutUseCase);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly authRepository = inject(AuthRepository);
  protected readonly initials = initials;

  // "Agendar" no tiene ruta propia: agendar cita ya vive como acción dentro
  // de "Mis citas" (botón + diálogo), así que no se repite aquí.
  protected readonly items: NavItem[] = [
    { label: 'Inicio', path: '/cliente/inicio', icon: 'pi pi-home' },
    { label: 'Mis citas', path: '/cliente/citas', icon: 'pi pi-calendar' },
    { label: 'Barberos', path: '/cliente/barberos', icon: 'pi pi-users' },
    { label: 'Mi perfil', path: '/cliente/perfil', icon: 'pi pi-user' },
  ];

  protected readonly username = computed(
    () => this.authRepository.currentUser()?.username ?? '',
  );

  protected readonly mobileMenuOpen = signal(false);

  /**
   * La pantalla de inicio se dibuja a sangre: ocupa el área entera, sin el
   * ancho máximo ni el acolchado que enmarcan al resto de vistas. Lo declara
   * la propia ruta (`data.fullBleed`) para no cablear aquí ninguna URL.
   */
  protected readonly fullBleed = signal(false);

  constructor() {
    this.syncFullBleed();

    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe(() => this.mobileMenuOpen.set(false));

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.syncFullBleed());
  }

  private syncFullBleed(): void {
    // En el constructor la ruta hija ya existe pero aún no tiene snapshot: se
    // resuelve al terminar la navegación, así que aquí se lee a la defensiva.
    const child = this.route.firstChild?.snapshot as
      | ActivatedRouteSnapshot
      | undefined;

    this.fullBleed.set(child?.data['fullBleed'] === true);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  logout(): void {
    this.logoutUseCase.execute();
    void this.router.navigateByUrl('/');
  }
}
