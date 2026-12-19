# bodogami-locadora (locadora.bodogami.tech) — produção / VPS. Uso: make <alvo>
.DEFAULT_GOAL := help
.PHONY: help env check-env init up down deploy logs ps seed importar backup-uploads

COMPOSE = docker compose
API     = $(COMPOSE) exec -T locadora-api

help:
	@echo ""
	@echo "  bodogami-locadora — comandos (VPS)"
	@echo "  make env             Cria o .env com JWT_SECRET aleatório (não sobrescreve)"
	@echo "  make init            1ª instalação: sobe tudo, cria as tabelas na Neon e os planos"
	@echo "  make importar [n=50] Traz o acervo do site atual (todos, ou só n). Pode repetir"
	@echo "  make deploy          git pull + build + sobe (fluxo padrão)"
	@echo "  make up / down       Sobe / para os containers"
	@echo "  make logs [s=locadora-api]   make ps"
	@echo "  make backup-uploads  Copia as capas dos jogos para backups/"
	@echo ""

env:
	@if [ -f .env ]; then echo ".env já existe — nada a fazer."; exit 0; fi; \
	cp .env.prod.example .env; \
	sed -i "s|^JWT_SECRET=__GERAR__|JWT_SECRET=$$(openssl rand -hex 32)|" .env; \
	chmod 600 .env; \
	echo "✓  .env criado. Preencha a Neon, ADMIN_EMAILS e o Firebase."

check-env:
	@test -f .env || { echo "✗  .env não encontrado. Rode 'make env'."; exit 1; }
	@for key in DATABASE_URL DATABASE_URL_UNPOOLED JWT_SECRET ADMIN_EMAILS VITE_FIREBASE_API_KEY VITE_FIREBASE_AUTH_DOMAIN VITE_FIREBASE_PROJECT_ID VITE_FIREBASE_APP_ID; do \
	  grep -qE "^$$key=.+" .env || { echo "✗  $$key está vazio no .env."; exit 1; }; done

init: check-env
	$(COMPOSE) up -d --build --wait
	@$(MAKE) --no-print-directory seed
	@echo "✓  No ar. Agora traga o acervo com: make importar"

up: check-env
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

deploy: check-env
	git pull
	$(COMPOSE) up -d --build --wait
	docker image prune -f
	@echo "✓  Deploy concluído."

logs:
	$(COMPOSE) logs -f --tail 100 $(s)

ps:
	$(COMPOSE) ps

seed:
	$(API) node dist/scripts/seed

importar:
	$(API) node dist/scripts/import-acervo $(if $(n),--limite $(n))

backup-uploads:
	@mkdir -p backups
	docker run --rm -v bodogami-locadora_uploads:/data:ro -v "$(CURDIR)/backups:/out" alpine tar -czf /out/uploads-$$(date +%Y%m%d-%H%M%S).tar.gz -C /data .
