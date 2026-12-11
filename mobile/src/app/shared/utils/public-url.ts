import { environment } from '../../../environments/environment';

/**
 * El enlace de la página pública de un negocio, el que el dueño comparte con
 * sus clientes: `<origen>/n/<slug>`, como en la web.
 *
 * El origen es el de donde corre la app —en desarrollo, la IP del PC con el
 * puerto del servidor, que es lo que un móvil de la misma red sabe abrir—,
 * salvo que la compilación diga otro. En la app nativa el origen es el del
 * WebView y no le sirve a nadie de fuera: ahí manda `environment.publicUrl`.
 */
export function publicBusinessUrl(slug: string): string {
  const origin = environment.publicUrl || window.location.origin;

  return `${origin.replace(/\/+$/, '')}/n/${slug}`;
}
