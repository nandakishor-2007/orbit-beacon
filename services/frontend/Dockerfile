# ---- Stage 1: build the site ----
FROM node:24.23.0-alpine3.25 AS build
WORKDIR /app
COPY package.json build.js ./
COPY src ./src
RUN npm run build

# ---- Stage 2: serve it ----
FROM nginxinc/nginx-unprivileged:1.31.7-alpine
USER root
RUN apk upgrade --no-cache
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
