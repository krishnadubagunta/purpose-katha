NETWORK := purpose-net

.PHONY: install dev build start up down restart logs

install:
	npm install

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

up:
	@docker network inspect $(NETWORK) >/dev/null 2>&1 || (echo "Error: network '$(NETWORK)' not found. Start purpose-infra first." && exit 1)
	docker compose up -d

down:
	docker compose down

restart: down up

logs:
	docker compose logs -f
