# Сборка: Node и пакеты остаются в этом этапе.
FROM node:24.24.0-alpine AS build
WORKDIR /app
# Пакеты ставятся отдельным слоем: он обновляется, только когда меняется список пакетов.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

# Запуск: только nginx и готовые файлы. Образ сам работает не от root и слушает 8080.
FROM nginx/nginx-unprivileged:1.30.9-alpine-slim
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
