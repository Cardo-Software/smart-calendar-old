# Una sola imagen para develop y producción: todo valor propio del entorno
# (DATABASE_URL, JWT, Resend, URLs públicas, CORS) llega en tiempo de ejecución
# desde el env file del Quadlet, nunca desde la imagen. Ver deploy/README.md.
FROM node:24-bookworm-slim AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# El usuario sin privilegios de la imagen de node. La app sólo lee sus
# archivos, así que /app sigue siendo de root.
USER node

EXPOSE 3000

# node directamente y no `npm run start:prod`: mismo punto de entrada y node
# queda como PID 1, así el SIGTERM de Podman llega a los shutdown hooks de Nest
# (cierre del pool de MySQL).
CMD ["node", "dist/main.js"]
