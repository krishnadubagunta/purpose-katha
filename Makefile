.PHONY: build build-client build-server run run-client run-server

build: build-client build-server

build-client:
	cd client && npm run build

build-server:
	cd server && npm run build

run-client:
	cd client && npm run preview

run-server:
	cd server && npm run start

run: build
	@set -e; \
	trap 'kill 0' INT TERM EXIT; \
	$(MAKE) run-client & \
	$(MAKE) run-server & \
	wait
