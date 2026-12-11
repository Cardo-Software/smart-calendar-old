# Despliegue (Podman Quadlet, rootless)

CI (`.gitlab-ci.yml` en la raíz) publica en DigitalOcean Container Registry:

| Rama protegida | API | Web |
| --- | --- | --- |
| `develop` | `smart-calendar-api:develop` + `:<sha>` | `smart-calendar-web:develop` + `:develop-<sha>` |
| `main` | `smart-calendar-api:production` + `:<sha>` | `smart-calendar-web:production` + `:production-<sha>` |

Ambas imágenes viven en `registry.digitalocean.com/container-registry-cluster/`.
Nada en CI toca el servidor: cada entorno corre como un servicio systemd rootless
del usuario `rocky`, y `podman-auto-update.timer` recoge cada imagen nueva a los
pocos minutos del push.

- La **API** es una sola imagen para los dos entornos: todo lo propio del entorno
  llega del env file (sección 3). Por eso su tag inmutable es sólo `:<sha>`.
- La **web** se compila por entorno: el origen de la API va dentro del bundle
  (`web/src/environments/environment.{develop,production}.ts`). Las dos imágenes
  **no** son intercambiables, y su tag inmutable lleva el entorno.

| Entorno | Web (pública) | API (pública) | Puerto API | Puerto web |
| --- | --- | --- | --- | --- |
| develop | `smart-calendar-dev.delta-labs.tech` | `smart-calendar-api-dev.delta-labs.tech` | `127.0.0.1:3300` | `127.0.0.1:3301` |
| production | `smart-calendar.delta-labs.tech` | `smart-calendar-api.delta-labs.tech` | `127.0.0.1:3310` | `127.0.0.1:3311` |

Los contenedores sólo escuchan en `127.0.0.1`; Cloudflare Tunnel publica cada
hostname en su puerto. La web llama a la API en su propio hostname (otro origen),
así que la API debe listar el origen de la web en `CORS_ALLOWED_ORIGINS`.

## 0. Requisitos en GitLab (una vez)

- `develop` y `main` como **ramas protegidas** (Settings > Repository > Protected
  branches). `main` todavía no existe: créala desde `develop` cuando develop esté
  verificado.
- Variable `DOCR_TOKEN` (Settings > CI/CD > Variables): token de **escritura** del
  registro, *Protected* y *Masked*. En una rama sin proteger no se inyecta y los
  jobs de release ni siquiera aparecen.
- Un runner con el tag `kubernetes` disponible para el proyecto (lo usan todos los
  jobs).
- "Auto-cancel redundant pipelines" activado (Settings > CI/CD > General
  pipelines): GitLab 15.1 no soporta `workflow:auto_cancel`.
- Valida el YAML en CI/CD > Editor (pestaña *Validate*) antes del primer push.

## 1. Preparación del host (como rocky)

Parte de esto ya puede estar hecho por identidad-digital (login del registro,
timer de auto-update, linger); revisa antes de repetirlo.

```bash
sudo loginctl enable-linger rocky
loginctl show-user rocky -p Linger   # Linger=yes

podman login --authfile ~/.config/containers/auth.json registry.digitalocean.com
mkdir -p ~/.config/containers/systemd ~/.config/smart-calendar
chmod 700 ~/.config/smart-calendar
```

Usa un token de **sólo lectura** para el login del servidor. El auth file por
defecto vive en `$XDG_RUNTIME_DIR`, que se borra al reiniciar;
`~/.config/containers/auth.json` persiste y lo leen `podman pull` y
`podman auto-update`.

Comprueba que los cuatro puertos estén libres (sólo debe salir la cabecera):

```bash
ss -ltnp 'sport >= :3300 and sport <= :3311'
```

## 2. MySQL y migraciones

Una base por entorno (MySQL 8). La API no habla TLS con la base: la instancia debe
aceptar conexiones sin TLS desde la IP del VPS.

Las migraciones (`api/database/NN_*.sql`) **no** corren en CI ni dentro de la
imagen: se aplican a mano, desde un checkout de `api/` con dependencias instaladas,
y son forward-only.

```bash
cd api
DATABASE_URL='mysql://USUARIO:CLAVE@HOST:PUERTO/smart_calendar' npm run db:migrate
```

**Aplica siempre el SQL antes de hacer push de la imagen que lo necesita.**
Auto-update despliega a los pocos minutos del push, y volver a una imagen anterior
no deshace el esquema. Primero develop; producción antes de mergear a `main`.
Nunca corras `npm run db:seed` contra producción.

## 3. Env files de la API

Uno por entorno, modo 600, `CLAVE=valor` por línea y **sin comillas** (Podman pasa
los valores literalmente, comillas incluidas). Las claves salen de
`api/.env.example`. `NODE_ENV` y `PORT` los fija la unidad: no los pongas aquí.

```bash
cat > ~/.config/smart-calendar/api-develop.env <<'EOT'
DATABASE_URL=mysql://<usuario>:<clave>@<host>:<puerto>/smart_calendar
LOG_LEVEL=info
CORS_ALLOWED_ORIGINS=https://smart-calendar-dev.delta-labs.tech
SCHEDULER_ENABLED=true
JWT_SECRET=<openssl rand -base64 48>
JWT_REFRESH_SECRET=<otro openssl rand -base64 48>
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d
RESEND_API_KEY=<clave de Resend de develop>
MAIL_FROM=Smart Calendar <no-reply@delta-labs.tech>
MAIL_REPLY_TO=
TRUST_PROXY=true
API_PUBLIC_URL=https://smart-calendar-api-dev.delta-labs.tech
APP_PUBLIC_URL=https://smart-calendar-dev.delta-labs.tech
BOOKING_ACTION_TTL=3d
OTP_TTL=10m
EMAIL_VERIFICATION_TTL=24h
ACCOUNT_DELETION_TTL=1h
STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
STORAGE_REGION=auto
STORAGE_BUCKET=smart-calendar-dev
STORAGE_ACCESS_KEY_ID=<access key del token de R2>
STORAGE_SECRET_ACCESS_KEY=<secret del token de R2>
PHOTO_PUBLIC_BASE_URL=<URL pública del bucket, sin / final>
EOT
chmod 600 ~/.config/smart-calendar/api-develop.env
```

`api-production.env` es igual con los valores de producción: su base,
`CORS_ALLOWED_ORIGINS=https://smart-calendar.delta-labs.tech`,
`API_PUBLIC_URL=https://smart-calendar-api.delta-labs.tech`,
`APP_PUBLIC_URL=https://smart-calendar.delta-labs.tech`, su propia clave de Resend
y sus **propios** `JWT_SECRET` y `JWT_REFRESH_SECRET` (nunca reutilices los de
develop).

- `TRUST_PROXY=true`: detrás de Cloudflare la IP real llega en `X-Forwarded-For`, y
  el límite de peticiones por IP depende de ella.
- `SCHEDULER_ENABLED=true`: el cron de recordatorios corre dentro del contenedor;
  hay un solo contenedor por entorno, así que no se duplica.
- `MAIL_FROM` debe pertenecer a un dominio verificado en Resend.
- `SEED_PASSWORD` no hace falta en el servidor.
- `STORAGE_*` y `PHOTO_PUBLIC_BASE_URL`: bucket de fotos (Cloudflare R2), uno por
  entorno. Producción debe servir sus fotos desde un dominio propio conectado al
  bucket (R2 > bucket > Settings > Custom Domains), no desde `r2.dev`, que tiene
  límite de peticiones. Sin estas claves la API sigue guardando las fotos en la
  base.

### Pasar las fotos de la base al bucket (una vez por entorno)

Con las claves ya en el env file y la imagen nueva desplegada, desde un checkout
de `api/` con el mismo bucket y la misma base en su `.env`:

```bash
npm run db:migrate-photos -- --dry-run   # cuántas quedan por subir
npm run db:migrate-photos
```

Sube cada foto que siga como data URL y deja su URL en la base. Se puede repetir:
sólo toca lo que falta. Respalda las tablas `business`, `resource` y
`resource_portfolio_item` antes de la primera pasada.

## 4. Cloudflare Tunnel

En el túnel del VPS, una ruta pública por hostname:

| Hostname | Servicio |
| --- | --- |
| `smart-calendar-dev.delta-labs.tech` | `http://127.0.0.1:3301` |
| `smart-calendar-api-dev.delta-labs.tech` | `http://127.0.0.1:3300` |
| `smart-calendar.delta-labs.tech` | `http://127.0.0.1:3311` |
| `smart-calendar-api.delta-labs.tech` | `http://127.0.0.1:3310` |

## 5. Instalar y arrancar

Después del primer pipeline verde de cada rama (las imágenes deben existir):

```bash
cp deploy/smart-calendar-*-develop.container ~/.config/containers/systemd/
systemctl --user daemon-reload
systemctl --user start smart-calendar-api-develop smart-calendar-web-develop
```

Producción igual con `*-production.container`. Quadlet genera las unidades
`.service`, así que no se pueden `enable`: la sección `[Install]` de cada
`.container` las arranca al boot.

## 6. Actualizaciones automáticas

El timer de serie corre una vez al día. Si no está ya sobrescrito por otro
proyecto de `rocky` (identidad-digital lo hace), revisa cada dos minutos:

```bash
systemctl --user cat podman-auto-update.timer   # puede existir ya un override.conf
mkdir -p ~/.config/systemd/user/podman-auto-update.timer.d
cat > ~/.config/systemd/user/podman-auto-update.timer.d/override.conf <<'EOT'
[Timer]
OnCalendar=
OnCalendar=*:0/2
RandomizedDelaySec=0
EOT
systemctl --user daemon-reload
systemctl --user enable --now podman-auto-update.timer
```

## Operar

```bash
systemctl --user status smart-calendar-api-develop
journalctl --user -u smart-calendar-api-develop -f
podman healthcheck run smart-calendar-api-develop && echo healthy
curl -fsS http://127.0.0.1:3300/api/health    # {"status":"ok","database":"up"}
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3301/
podman auto-update --dry-run                   # qué actualizaría el timer
podman inspect smart-calendar-web-develop \
  --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'
```

`/api/health` responde 200 también con la base caída (`"database":"down"`): el
health check de la unidad es sólo de vida; revisa `database` para saber si la base
responde.

Tras editar un `.container`:

```bash
systemctl --user daemon-reload
systemctl --user restart smart-calendar-api-develop
```

## Rollback

Fija una build anterior con un drop-in; auto-update se queda en ese tag hasta que
borres el drop-in. API con `:<sha>`, web con `:<entorno>-<sha>`:

```bash
mkdir -p ~/.config/containers/systemd/smart-calendar-web-production.container.d
cat > ~/.config/containers/systemd/smart-calendar-web-production.container.d/pin.conf <<'EOT'
[Container]
Image=registry.digitalocean.com/container-registry-cluster/smart-calendar-web:production-<sha>
EOT
systemctl --user daemon-reload
systemctl --user restart smart-calendar-web-production
```

Borra `pin.conf`, recarga y reinicia para volver al tag móvil. Un rollback de la
API no deshace migraciones ya aplicadas.

## Monorepo y `rules:changes`

Cada app sólo se construye si cambió su carpeta o `.gitlab-ci.yml`. Si el release
de una app falla y el siguiente push sólo toca la otra, la primera no se
reconstruye: reintenta su job o lanza *Run pipeline* sobre la rama, que ignora
`changes` y reconstruye las dos.
