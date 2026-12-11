import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import type { SearchbarCustomEvent } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronForwardOutline,
  peopleOutline,
  searchOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { ClientsApi } from '../../api/clients.api';
import type { Client } from '../../api/clients.types';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { initials } from '../../shared/utils/initials';

/**
 * La cartera de clientes: buscar a quien llama y abrir su ficha.
 *
 * Es de sólo lectura. Las fichas nacen cuando alguien se registra en la app,
 * no en el mostrador: así nadie se queda con la cuenta de otro por haber
 * dado su teléfono en la barra.
 */
@Component({
  selector: 'app-admin-clients',
  imports: [
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonSearchbar,
    IonTitle,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-clients.page.html',
  styleUrls: ['./admin-clients.page.scss'],
})
export class AdminClientsPage {
  private readonly clientsApi = inject(ClientsApi);
  private readonly router = inject(Router);

  readonly initials = initials;

  readonly clients = signal<Client[]>([]);
  readonly searchTerm = signal('');
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    addIcons({ chevronForwardOutline, peopleOutline, searchOutline });

    // Ionic no llama a `ionViewWillEnter` en esta app: se carga aquí.
    this.load();
  }

  onSearch(event: SearchbarCustomEvent): void {
    this.searchTerm.set(event.detail.value ?? '');
    this.load();
  }

  openClient(clientId: string): void {
    void this.router.navigate(['/admin/clientes', clientId]);
  }

  private load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.clientsApi
      .list({ search: this.searchTerm() || undefined })
      .subscribe({
        next: (clients) => {
          this.clients.set(clients);
          this.isLoading.set(false);
        },
        error: (error: unknown) => {
          this.isLoading.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }
}
