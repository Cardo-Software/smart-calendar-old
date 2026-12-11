import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import { BUSINESS_TYPES } from '../../../core/domain/business/business.models';
import { verticalPreset } from '../../../core/domain/business/vertical.presets';
import type { BookingStatus } from '../../../core/domain/bookings/bookings.models';
import { AuthStore } from '../../../data/auth/auth.store';
import { AvatarInitials, BrandLogo, StatusBadge } from '../../shared/atoms';

/** Portada del SaaS: propuesta de valor, verticales, cómo funciona y CTA. */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, ButtonModule, AvatarInitials, BrandLogo, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './landing.html',
  host: { '(window:scroll)': 'onScroll()' },
})
export class LandingPage {
  protected readonly auth = inject(AuthStore);
  /** La cabecera fija gana su línea inferior en cuanto el contenido pasa por debajo. */
  protected readonly scrolled = signal(false);
  protected readonly verticals = BUSINESS_TYPES.map((type) => verticalPreset(type));
  protected readonly year = new Date().getFullYear();
  protected readonly perks = ['Gratis', 'Sin tarjeta', 'Listo en 3 minutos'];
  /** Filas del mockup del héroe; la barra lleva el color del profesional. */
  protected readonly agenda: {
    time: string;
    who: string;
    what: string;
    status: BookingStatus;
    bar: string;
  }[] = [
    {
      time: '09:00',
      who: 'Ana Torres',
      what: 'Corte · con Ana',
      status: 'CONFIRMED',
      bar: 'bg-primary',
    },
    {
      time: '10:00',
      who: 'Luis Vega',
      what: 'Tinte · con Carlos',
      status: 'PENDING',
      bar: 'bg-amber-400',
    },
    {
      time: '11:30',
      who: 'Mesa 3 · 4 personas',
      what: 'Reserva',
      status: 'CONFIRMED',
      bar: 'bg-emerald-500',
    },
    {
      time: '13:00',
      who: 'María López',
      what: 'Peinado · con Eva',
      status: 'COMPLETED',
      bar: 'bg-primary-300',
    },
  ];
  protected readonly steps = [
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
      text: 'Tus clientes reservan solos, tú confirmas con un clic y el recordatorio sale por su cuenta.',
    },
  ];
  protected readonly features = [
    {
      icon: 'pi pi-globe',
      key: 'publicPage',
      title: 'Página pública propia',
      text: 'smartcalendar.lol/n/tu-negocio con tus fotos, tu equipo y disponibilidad real.',
    },
    {
      icon: 'pi pi-bell',
      key: 'reminders',
      title: 'Recordatorios automáticos',
      text: 'Correo antes de la cita con botones de confirmar o cancelar. Tú decides con cuántas horas.',
    },
    {
      icon: 'pi pi-calendar',
      key: 'agenda',
      title: 'Agenda día y semana',
      text: 'Confirma, reagenda, marca completadas o no asistió sin salir de una pantalla.',
    },
    {
      icon: 'pi pi-users',
      key: 'clients',
      title: 'Tus clientes, con historial',
      text: 'Cada visita queda registrada, con su historial y sus datos de contacto.',
    },
  ];

  protected onScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }
}
