# ---- Stage 1: install the libraries ----
FROM node:24.23.0-alpine3.25 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- Stage 2: the image we actually run ----
FROM node:24.23.0-alpine3.25
USER root
RUN apk upgrade --no-cache
ENV NODE_ENV=production
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY migrations ./migrations

ARG GIT_SHA=unknown
ARG BUILD_TIME=unknown
ARG GITHUB_USER=unknown
ENV GIT_SHA=$GIT_SHA BUILD_TIME=$BUILD_TIME GITHUB_USER=$GITHUB_USER
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/health || exit 1
CMD ["node", "src/index.js"]
