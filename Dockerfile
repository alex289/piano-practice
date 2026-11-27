FROM node:26-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# The locked dependencies ship binaries for this platform.
RUN npm ci --ignore-scripts --no-audit --no-fund \
  && node -e "new (require('better-sqlite3'))(':memory:').close()"
COPY . .
RUN npm run build && npm run check && npm test

FROM node:26-trixie-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/app/data/practice.sqlite
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/drizzle ./drizzle
RUN install -d -o node -g node /app/data
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
