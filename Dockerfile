FROM node:22-bookworm-slim AS build

ARG BASE_PATH=
ENV BASE_PATH=${BASE_PATH}

WORKDIR /app
COPY package*.json ./
# COPY .env ./ # Handled via docker-compose or environment variables
RUN npm ci --omit=dev
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY serve.js ./serve.js
COPY prompts ./prompts
COPY vendor ./vendor

EXPOSE 3000

CMD ["node", "serve.js"]
