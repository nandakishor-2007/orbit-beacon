FROM node:24.23.0-alpine3.25 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev


FROM node:24.23.0-alpine3.25
USER root
RUN apk upgrade --no-cache
ENV NODE_ENV=production
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER node
RUN apk upgrade --no-cache
HEALTHCHECK --interval=15s --timeout=3s --start-period=15s --retries=3 \
  CMD test -n "$(find /tmp/worker-heartbeat -mmin -1 2>/dev/null)" || exit 1
CMD ["node", "src/index.js"]
