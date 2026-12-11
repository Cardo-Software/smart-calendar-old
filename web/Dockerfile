# Una imagen por entorno: el origen de la API (smart-calendar-api[-dev].delta-labs.tech)
# se compila dentro según BUILD_CONFIGURATION, que CI pasa por rama
# (develop -> develop, main -> production). Las dos imágenes no son intercambiables.
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Configuración de angular.json: `production` usa environment.production.ts y
# `develop` environment.develop.ts.
ARG BUILD_CONFIGURATION=production
RUN npx ng build --configuration="${BUILD_CONFIGURATION}"

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/web/browser /usr/share/nginx/html

EXPOSE 80
