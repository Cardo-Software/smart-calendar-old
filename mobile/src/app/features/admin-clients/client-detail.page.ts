import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  callOutline,
  chevronBackOutline,
  mailOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import type { Booking } from '../../api/bookings.types';
import { ClientsApi } from '../../api/clients.api';
import type { ClientDetail } from '../../api/clients.types';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { StatusTagComponent } from '../../shared/components/status-tag.component';
import { formatLongDate } from '../../shared/utils/calendar-day';
import { initials } from '../../shared/utils/initials';

/**
 * La ficha de un cliente: cómo localizarle y todo lo que ha pasado por su
 * nombre. Es de sólo lectura, igual que la lista; las reservas se tocan en la
 * agenda, que es donde el mostrador las tiene delante, y hasta allí lleva
 * tocar cualquiera del historial.
 */
@Component({
  selector: 'app-client-detail',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonTitle,
    IonToolbar,
    SkeletonComponent,
    StatusTagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './client-detail.page.html',
  styleUrls: ['./client-detail.page.scss'],
})
export class ClientDetailPage {
  private readonly clientsApi = inject(ClientsApi);
  private readonly nav = inject(NavController);
  private readonly router = inject(Router);

  /** El id llega de la ruta por `withComponentInputBinding`. */
  readonly clientId = input.required<string>();

  readonly initials = initials;

  readonly client = signal<ClientDetail | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    addIcons({ callOutline, chevronBackOutline, mailOutline });

    effect(() => this.load(this.clientId()));
  }

  /**
   * Con `NavController` y no con `Router`: navegar por URL cuenta como ir
   * hacia delante y la pantalla entra deslizándose desde la derecha, que es
   * justo lo contrario de lo que hace este botón. `navigateBack` marca la
   * dirección y la animación se reproduce al revés, como en cualquier app
   * del teléfono.
   */
  goBack(): void {
    void this.nav.navigateBack('/admin/clientes');
  }

  readableDate(booking: Booking): string {
    return formatLongDate(booking.date);
  }

  /** La reserva se abre en la agenda, en su día y con su hoja encima. */
  openBooking(booking: Booking): void {
    void this.router.navigate(['/admin/agenda'], {
      queryParams: { bookingId: booking.id },
    });
  }

  private load(clientId: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.clientsApi.get(clientId).subscribe({
      next: (client) => {
        this.client.set(client);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
