import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { AuthRepository } from '../../../domain/auth/auth.repository';
import { LogoutUseCase } from '../../../domain/auth/use-cases';
import { initials } from '../../shared/initials';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

/** Marco de navegación de toda pantalla de administrador: barra lateral fija. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-layout.html',
})
export class AdminLayout {
  private readonly logoutUseCase = inject(LogoutUseCase);
  private readonly router = inject(Router);
  protected readonly authRepository = inject(AuthRepository);
  protected readonly initials = initials;

  protected readonly items: NavItem[] = [
    { label: 'Agenda', path: '/admin/agenda', icon: 'pi pi-calendar' },
    { label: 'Barberos', path: '/admin/barberos', icon: 'pi pi-users' },
    { label: 'Clientes', path: '/admin/clientes', icon: 'pi pi-address-book' },
    { label: 'Barbería', path: '/admin/perfil', icon: 'pi pi-shop' },
  ];

  protected readonly username = computed(
    () => this.authRepository.currentUser()?.username ?? '',
  );

  protected readonly mobileMenuOpen = signal(false);

  constructor() {
    // Cierra el menú móvil al navegar; sin esto queda abierto tapando la
    // pantalla nueva tras elegir una opción.
    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe(() => this.mobileMenuOpen.set(false));
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  logout(): void {
    this.logoutUseCase.execute();
    void this.router.navigateByUrl('/');
  }
}
