import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  PreloadAllModules,
  RouteReuseStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { authTokenInterceptor } from './app/core/interceptors/auth-token.interceptor';
import { clientPreviewInterceptor } from './app/core/interceptors/client-preview.interceptor';
import { errorInterceptor } from './app/core/interceptors/error.interceptor';
import { unauthorizedInterceptor } from './app/core/interceptors/unauthorized.interceptor';
import { unwrapInterceptor } from './app/core/interceptors/unwrap.interceptor';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    /*
     * Toda la app se pinta con el material de iOS, también en Android: es la
     * apariencia que pidió el negocio. Sin esto, Ionic elegiría según el
     * teléfono y la misma pantalla se vería distinta en cada uno.
     */
    provideIonicAngular({ mode: 'ios' }),
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    /*
     * El orden importa y es el mismo que en la web. En la petición corren de
     * arriba abajo; en la respuesta, de abajo arriba. Así unwrap ve el cuerpo
     * crudo del backend y error es el último en tocar el fallo antes de que
     * llegue a la pantalla. La vista de cliente va delante de todos: lo que
     * responde ella no llega a salir.
     */
    provideHttpClient(
      withInterceptors([
        clientPreviewInterceptor,
        errorInterceptor,
        unauthorizedInterceptor,
        authTokenInterceptor,
        unwrapInterceptor,
      ]),
    ),
  ],
});
