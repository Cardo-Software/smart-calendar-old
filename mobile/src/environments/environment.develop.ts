/**
 * Entorno develop desplegado, el mismo servidor que la web de dev. La app
 * nativa llama desde `https://localhost`: ese origen tiene que estar en el
 * CORS_ALLOWED_ORIGINS de la API de dev.
 */
export const environment = {
  production: true,
  apiUrl: 'https://smart-calendar-api-dev.delta-labs.tech/api',
  /** Donde se publica la web; ver la nota en environment.ts. */
  publicUrl: 'https://smart-calendar-dev.delta-labs.tech',
  demoBusinessSlug: 'estetica-luz',
};
