FROM node:22-bookworm-slim AS client-build

WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

FROM node:22-bookworm-slim AS server-build

WORKDIR /app/server

COPY server/package*.json ./
RUN npm ci

COPY server/ ./
COPY client/src /app/client/src
RUN npm run build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app/server

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY prompts /app/prompts
COPY --from=client-build /app/client/dist /app/client/dist
COPY --from=server-build /app/server/dist ./dist

EXPOSE 3000

CMD ["node", "dist/server/src/index.js"]
