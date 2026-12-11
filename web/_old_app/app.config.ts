import {
  ApplicationConfig,
  ErrorHandler,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import { ConfirmationService, MessageService } from 'primeng/api';
import { BrandPreset } from './core/theme/brand-preset';

import { AuthApi } from './api/auth.api';
import { BarbersApi } from './api/barbers.api';
import { ServicesApi } from './api/services.api';
import { ClientsApi } from './api/clients.api';
import { BusinessApi } from './api/business.api';
import { AvailabilityApi } from './api/availability.api';
import { AppointmentsApi } from './api/appointments.api';
import { MyProfileApi } from './api/my-profile.api';
import { AuthService } from './data/auth/auth.service';
import { AuthRepository } from './domain/auth/auth.repository';
import { AuthRepositoryImpl } from './domain/auth/auth.repository.impl';
import { BarbersRepository } from './domain/barbers/barbers.repository';
import { BarbersRepositoryImpl } from './domain/barbers/barbers.repository.impl';
import { ServicesRepository } from './domain/services/services.repository';
import { ServicesRepositoryImpl } from './domain/services/services.repository.impl';
import { ServicesService } from './data/services/services.service';
import { ClientsRepository } from './domain/clients/clients.repository';
import { ClientsRepositoryImpl } from './domain/clients/clients.repository.impl';
import { ClientsService } from './data/clients/clients.service';
import { BusinessRepository } from './domain/business/business.repository';
import { BusinessRepositoryImpl } from './domain/business/business.repository.impl';
import { BusinessService } from './data/business/business.service';
import { AvailabilityRepository } from './domain/availability/availability.repository';
import { AvailabilityRepositoryImpl } from './domain/availability/availability.repository.impl';
import { AvailabilityService } from './data/availability/availability.service';
import { AppointmentsRepository } from './domain/appointments/appointments.repository';
import { AppointmentsRepositoryImpl } from './domain/appointments/appointments.repository.impl';
import { AppointmentsService } from './data/appointments/appointments.service';
import { MyProfileRepository } from './domain/my-profile/my-profile.repository';
import { MyProfileRepositoryImpl } from './domain/my-profile/my-profile.repository.impl';
import { MyProfileService } from './data/my-profile/my-profile.service';
import { BarbersService } from './data/barbers/barbers.service';
import { QuietErrorHandler } from './core/errors';
import {
  authInterceptor,
  errorInterceptor,
  unauthorizedInterceptor,
  unwrapInterceptor,
} from './core/interceptors';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Los avisos benignos del navegador (ResizeObserver) no son fallos: se
    // descartan para que un error en rojo siga significando algo.
    { provide: ErrorHandler, useClass: QuietErrorHandler },
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withFetch(),
      // Orden exacto: error → auth → unauthorized(refresh) → unwrap(.data).
      // En la fase de respuesta se recorren al revés, así que unwrap ve la
      // respuesta cruda primero y error es quien la entrega, ya normalizada,
      // al componente.
      withInterceptors([
        errorInterceptor,
        authInterceptor,
        unauthorizedInterceptor,
        unwrapInterceptor,
      ]),
    ),
    providePrimeNG({
      theme: {
        preset: BrandPreset,
        options: {
          darkModeSelector: '.app-dark',
          // Las utilidades de Tailwind quedan después de primeng y pueden sobrescribirlo.
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
    }),

    // api.ts (abstracto) -> Service; Repository (abstracto) -> ImplRepository.
    { provide: AuthApi, useClass: AuthService },
    { provide: AuthRepository, useClass: AuthRepositoryImpl },
    { provide: BarbersApi, useClass: BarbersService },
    { provide: BarbersRepository, useClass: BarbersRepositoryImpl },
    { provide: ServicesApi, useClass: ServicesService },
    { provide: ServicesRepository, useClass: ServicesRepositoryImpl },
    { provide: ClientsApi, useClass: ClientsService },
    { provide: ClientsRepository, useClass: ClientsRepositoryImpl },
    { provide: BusinessApi, useClass: BusinessService },
    { provide: BusinessRepository, useClass: BusinessRepositoryImpl },
    { provide: AvailabilityApi, useClass: AvailabilityService },
    { provide: AvailabilityRepository, useClass: AvailabilityRepositoryImpl },
    { provide: AppointmentsApi, useClass: AppointmentsService },
    { provide: AppointmentsRepository, useClass: AppointmentsRepositoryImpl },
    { provide: MyProfileApi, useClass: MyProfileService },
    { provide: MyProfileRepository, useClass: MyProfileRepositoryImpl },

    // Toast y diálogos de confirmación, usados por cualquier feature.
    MessageService,
    ConfirmationService,
  ],
};
