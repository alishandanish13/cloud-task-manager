# Stage 1: install only the packages the app needs to run.
FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Stage 2: the final, small image.
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public

# Folders for the data file (/home/data is used on Azure). The app user must be able to write.
RUN mkdir -p /app/data /home/data && chown node:node /app/data /home/data

# The pipelines pass these in, so the running app can say which build it is.
ARG APP_VERSION=dev
ARG BUILT_BY=local
ENV APP_VERSION=$APP_VERSION \
    BUILT_BY=$BUILT_BY

# Do not run the app as the administrator (root).
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1

CMD ["node", "src/server.js"]
