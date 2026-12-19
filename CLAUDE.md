# CLAUDE.md — Bodogami Locadora

Veja o `README.md` para estrutura, execução e deploy.

- Backend segue o okaikei: regras puras em `modules/*/domain`, casos de uso em `modules/*/application/use-cases`, controllers e DTOs em `runtimes/api`.
- Toda rota de admin usa `@Admin('permissao')`. `@Admin()` sem argumentos é só para administradores.
- Status de cópia muda sempre com `updateMany` condicionado ao status anterior, para duas pessoas nunca levarem a mesma cópia.
- Quem altera jogo, cópia ou categoria chama `CatalogoService.invalidate()`.
- Datas de aluguel são `DATE`: use `shared/domain/dates.ts` no backend e `dia()` no frontend, nunca `new Date()` direto.
- Identidade do site vem do `bodogami-mainsite` (Fraunces, Manrope, `--red`, `--paper`, `--ink`).
