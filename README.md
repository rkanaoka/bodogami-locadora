# Bodogami Locadora

Catálogo e locação de jogos de tabuleiro: **locadora.bodogami.tech**. Site público com reserva online e painel em `/admin`.

| Pasta | O que é |
|---|---|
| `backend/` | API NestJS + Fastify + Prisma, com a mesma divisão de módulos do okaikei |
| `frontend/` | React + Vite: site (`src/pages/site`) e painel (`src/pages/admin`) |
| `docker-compose.yml`, `Makefile` | Produção na VPS, atrás do Traefik (`infra_default`) |

## Rodar localmente

```bash
docker compose -f docker-compose.dev.yml up -d   # Postgres em 127.0.0.1:5437
cp backend/.env.example backend/.env             # preencha JWT_SECRET
cp frontend/.env.example frontend/.env           # Firebase do okaikei

cd backend && npm install && npx prisma migrate deploy && npx prisma generate && npm run build
node --env-file=.env dist/scripts/seed
node --env-file=.env dist/scripts/import-acervo --limite 50
npm run start:dev                                # API em :3011

cd ../frontend && npm install && npm run dev     # http://localhost:5180
```

Testes: `npm test` em `backend/` (Node 21 ou mais novo).

## Neon

O projeto está ligado à Neon por `neon.ts`. Para usar o banco dela na sua máquina:

```bash
npm install && npm i -g neon
neon link                      # primeira vez: escolha o projeto "Bodogami Locadora"
neon checkout dev --create     # branch de testes, apagada sozinha em 7 dias
npm run build && npm run db:migrate && npm start
```

O `.env.local` (gerado por `neon env pull`, fora do Git) diz qual banco está em uso e vale mais que o `backend/.env`. **Se `NEON_BRANCH=production`, você está mexendo nos dados reais.**

## Publicar na VPS

1. **DNS:** registro A de `locadora.bodogami.tech` para o IP da VPS.
2. **Neon:** pegue `DATABASE_URL` e `DATABASE_URL_UNPOOLED` da branch `production` (Console › Connect, com e sem pooling).
3. **Firebase** (mesmo projeto do okaikei): Authentication › Settings › Authorized domains › adicione `locadora.bodogami.tech`.
4. Na VPS, com o repositório clonado:

```bash
make env        # gera o .env; preencha Neon, ADMIN_EMAILS e Firebase
make init       # sobe e cria as tabelas
make importar   # traz os ~945 jogos do site atual (cerca de 15 minutos)
```

Depois disso, cada atualização é `make deploy`.

## Como funciona

- **Jogo e cópia.** O catálogo mostra o jogo uma vez; o que se aluga são as cópias. O preço vem da categoria da cópia, e cópia sem categoria não é alugada.
- **Reserva.** O site separa uma cópia de cada jogo (`RESERVADO`). No painel, *Registrar retirada* cria os aluguéis, com prazo contando do dia. Cancelar devolve as cópias.
- **Status automáticos.** `ALUGADO` e `RESERVADO` só mudam por pedidos e aluguéis. A exceção é marcar como extraviada uma cópia alugada.
- **Atrasado** não é gravado: é um aluguel ativo com previsão vencida, no calendário de São Paulo.
- **Acesso ao painel.** Login Google. Quem está em `ADMIN_EMAILS` entra como administrador; os demais ficam pendentes até serem liberados em Usuários.
- **O importador** lê só o que é público. Jogos que o site atual mostra como não disponíveis entram como `INDISPONIVEL`, e é preciso ajustá-los no painel.
