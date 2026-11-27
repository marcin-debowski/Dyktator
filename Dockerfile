# syntax=docker/dockerfile:1

# ---------- Etap 1: build frontendu ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts ./
COPY game ./game
COPY shared ./shared
COPY web ./web
RUN npx vite build

# ---------- Etap 2: serwer ----------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    IN_DOCKER=1

# Tylko zależności serwera (ws, tsx).
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY tsconfig.json ./
COPY game ./game
COPY shared ./shared
COPY server ./server
COPY --from=build /app/dist ./dist

# Zapisy gier – montuj tu wolumen, żeby przetrwały restart kontenera.
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1

CMD ["node", "--import", "tsx", "server/index.ts"]
