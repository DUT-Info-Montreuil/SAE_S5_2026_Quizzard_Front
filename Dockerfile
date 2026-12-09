# Image du front Quizzard : build Vite puis service statique par nginx.
# Front et back sont derrière le même nginx (même origine) : VITE_API_URL est vide,
# donc chemins relatifs pour l'API et /ws déduit de l'origine de la page (src/shared/config/config.ts).

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG APP_VERSION=local
RUN printf 'VITE_API_URL=\n' > .env.production.local \
    && npm run build \
    && printf '%s\n' "$APP_VERSION" > dist/version.txt

FROM nginx:1.29-alpine
LABEL org.opencontainers.image.source="https://github.com/DUT-Info-Montreuil/SAE_S5_2026_Quizzard_Front"
RUN apk upgrade --no-cache
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
