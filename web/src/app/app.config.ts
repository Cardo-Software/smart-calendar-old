import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeEsMx from '@angular/common/locales/es-MX';
import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';

import { QuietErrorHandler } from './core/errors/quiet-error-handler';
import {
  authInterceptor,
  errorInterceptor,
  unauthorizedInterceptor,
  unwrapInterceptor,
} from './core/infrastructure/interceptors';
import { BrandPreset } from './core/theme/brand-preset';
import { routes } from './app.routes';

// Los pipes de moneda y fecha necesitan los datos del locale registrados.
registerLocaleData(localeEsMx);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: QuietErrorHandler },
    { provide: LOCALE_ID, useValue: 'es-MX' },
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Las pantallas bajo /n/:slug reciben el slug del padre como input.
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
    ),
    provideHttpClient(
      withFetch(),
      // Orden exacto: error → auth → unauthorized(refresh) → unwrap(.data).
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
          // Sólo tema claro.
          darkModeSelector: false,
          cssLayer: { name: 'primeng', order: 'theme, base, primeng' },
        },
      },
    }),
    // Toast y confirmación: instancias únicas para toda la app.
    MessageService,
    ConfirmationService,
  ],
};
