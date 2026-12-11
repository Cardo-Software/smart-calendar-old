import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowForwardOutline,
  briefcaseOutline,
  calendarOutline,
  cutOutline,
  globeOutline,
  leafOutline,
  medkitOutline,
  notificationsOutline,
  peopleOutline,
  restaurantOutline,
  sparklesOutline,
} from 'ionicons/icons';

import { environment } from '../../../environments/environment';
import { BUSINESS_VERTICALS } from '../../shared/utils/business-verticals';

interface LandingFeature {
  icon: string;
  title: string;
  text: string;
}

/**
 * La portada: lo primero que abre la app, como en la web. Habla con quien
 * tiene un negocio —qué es esto, para quién, cómo se empieza— y lo lleva a
 * crear el suyo o a entrar a su panel.
 *
 * El cliente que reserva no pasa por aquí: llega por el enlace de su negocio,
 * `/n/<slug>`, que es el que el dueño comparte al terminar el alta.
 */
@Component({
  selector: 'app-landing',
  imports: [IonButton, IonContent, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.page.html',
  styleUrls: ['./landing.page.scss'],
})
export class LandingPage {
  private readonly router = inject(Router);

  readonly verticals = BUSINESS_VERTICALS;

  readonly steps = [
    {
      title: 'Registra tu negocio',
      text: 'Elige tu giro, ponle nombre y obtén tu dirección pública al instante.',
    },
    {
      title: 'Configura tu equipo y horarios',
      text: 'Da de alta a tus profesionales o mesas, sus servicios y su semana de trabajo.',
    },
    {
      title: 'Comparte tu enlace',
      text: 'Tus clientes reservan solos, tú confirmas con un toque y el recordatorio sale por su cuenta.',
    },
  ];

  readonly features: LandingFeature[] = [
    {
      icon: 'globe-outline',
      title: 'Página pública propia',
      text: 'Tu enlace /n/tu-negocio con tus fotos, tu equipo y disponibilidad real.',
    },
    {
      icon: 'notifications-outline',
      title: 'Recordatorios automáticos',
      text: 'Correo antes de la cita con botones de confirmar o cancelar. Tú decides con cuántas horas.',
    },
    {
      icon: 'calendar-outline',
      title: 'Agenda día y semana',
      text: 'Confirma, reagenda, marca completadas o no asistió sin salir de una pantalla.',
    },
    {
      icon: 'people-outline',
      title: 'Tus clientes, con historial',
      text: 'Cada visita queda registrada, con su historial y sus datos de contacto.',
    },
  ];

  constructor() {
    addIcons({
      arrowForwardOutline,
      briefcaseOutline,
      calendarOutline,
      cutOutline,
      globeOutline,
      leafOutline,
      medkitOutline,
      notificationsOutline,
      peopleOutline,
      restaurantOutline,
      sparklesOutline,
    });
  }

  goToSignup(): void {
    void this.router.navigateByUrl('/registrar-negocio');
  }

  goToLogin(): void {
    void this.router.navigateByUrl('/login');
  }

  /** La página pública de un negocio de ejemplo, tal y como la ve un cliente. */
  goToDemo(): void {
    void this.router.navigateByUrl(`/n/${environment.demoBusinessSlug}`);
  }
}
