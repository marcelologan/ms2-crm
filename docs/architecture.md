# Arquitetura do Sistema — MS² CRM (MVP)

## 1. Topologia e Stack
- **Monorepo:**
  - `/backend`: API REST em Node.js, Express, TypeScript e `mysql2/promise` (SQL explícito, sem ORM).
  - `/frontend`: SPA em React, Vite, TypeScript e Tailwind CSS (Dark Mode).
- **Autenticação:** Stateless via JWT (`Bearer Token`) contendo `{ id, role }`. Senhas com `bcrypt`.
- **Seed Inicial:** Comando `npm run seed` em `/backend` garante a criação idempotente das tabelas `users`, `leads`, `lead_stage_history` e `lead_interactions` (caso não existam) e insere o usuário `GESTOR` inicial.

## 2. Arquitetura em Camadas (`/backend/src`)
O fluxo de dependências é estritamente unidirecional:
`routes` → `controllers` → `services` → `repositories` → `database (MySQL)`

- **`types/` e `dtos/`:** Interfaces de domínio e contratos de entrada/saída (`camelCase`).
- **`middlewares/`:** Autenticação JWT (`ensureAuthenticated`) e autorização por perfil (`ensureRole('GESTOR')`).
- **`repositories/`:** Única camada autorizada a executar queries SQL. Responsável por mapear `snake_case` (banco) para `camelCase` (aplicação).
- **`services/`:** Regras de negócio (RN01 a RN06), validações de transição de etapa e controle de transações (`beginTransaction` / `commit` / `rollback`).
- **`controllers/`:** Recebe `Request`, extrai parâmetros/usuário autenticado, chama o `Service` e devolve status HTTP padronizado (`200`, `201`, `400`, `401`, `403`, `404`).
- **`routes/`:** Arquivos por recurso (`auth.routes.ts`, `users.routes.ts`, `leads.routes.ts`, `dashboard.routes.ts`) agregados obrigatoriamente em `routes/index.ts`.

## 3. Máquina de Estados do Funil (Leads)

```mermaid
stateDiagram-v2
    [*] --> NOVO: Cadastro (RF03)
    NOVO --> [*]: Hard Delete (Apenas Gestor - RN06)
    NOVO --> QUALIFICADO
    QUALIFICADO --> PROPOSTA_ENVIADA
    PROPOSTA_ENVIADA --> NEGOCIACAO
    
    QUALIFICADO --> NOVO: Retrocesso
    PROPOSTA_ENVIADA --> QUALIFICADO: Retrocesso
    NEGOCIACAO --> PROPOSTA_ENVIADA: Retrocesso

    NOVO --> PERDIDO: Motivo obrigatório (RN03)
    QUALIFICADO --> PERDIDO: Motivo obrigatório (RN03)
    PROPOSTA_ENVIADA --> PERDIDO: Motivo obrigatório (RN03)
    NEGOCIACAO --> PERDIDO: Motivo obrigatório (RN03)

    NEGOCIACAO --> GANHO: Fechamento (RF07)
    
    GANHO --> NEGOCIACAO: Reabertura (Apenas Gestor - RN04)
    PERDIDO --> NEGOCIACAO: Reabertura (Apenas Gestor - RN04)
```

## 4. Contratos Principais da API (`/api`)
- `GET /health` — Verifica a saúde da API e valida a conectividade com o banco de dados MySQL.
- `POST /auth/login` — Autentica usuário ativo e retorna `{ token, user }` (`401` para credenciais inválidas, `403` para usuário inativo).
- `GET /users` (`?role=GESTOR|VENDEDOR` opcional) | `POST /users` | `PATCH /users/:id/status` — Gestão de equipe (apenas `GESTOR`; `409` em e-mail duplicado; bloqueio de auto-inativação).
- `GET /leads` (`?stage=`, `?ownerId=`, `?search=` opcionais) — Lista leads (filtrado por `ownerId` do próprio usuário se `VENDEDOR` — RN01; todos se `GESTOR`).
- `POST /leads` — Cria lead na etapa `NOVO` e grava primeiro registro em `lead_stage_history` na mesma transação (`403` se `VENDEDOR` tentar atribuir a outro `ownerId` — RF04).
- `PATCH /leads/:id` — Atualiza dados comerciais (bloqueado para outro vendedor — RN01 — e se `GANHO` ou `PERDIDO` — RN04).
- `PATCH /leads/:id/owner` — Transfere carteira para usuário ativo (apenas `GESTOR` — RF04).
- `PATCH /leads/:id/stage` — Move etapa do funil dentro de transação (valida máquina de estados e carteira **RN01**; exige `lossReason` se `PERDIDO`; registra `closedAt` ao encerrar e limpa `lossReason`/`closedAt` ao reabrir para `NEGOCIACAO` via `GESTOR` — **RN04**; grava log em `lead_stage_history`).
- `DELETE /leads/:id` — Exclusão física (`204 No Content`) permitida apenas para `GESTOR` quando `stage === 'NOVO'` (RN06).
- `GET /leads/:id/interactions` | `POST /leads/:id/interactions` — Histórico imutável de interações comerciais com isolamento de carteira (**RN01**) e sem endpoints de edição ou exclusão (**RN05**).
- `GET /leads/:id/stage-history` — Histórico imutável de movimentações de etapa do funil para composição da timeline unificada (**RN01**, **RN05**).
- `GET /dashboard/metrics` (`?ownerId=` opcional para `GESTOR`) — Calcula agregações no MySQL: totais de leads e valor estimado por etapa (6 etapas fixas), valor total em negociação (etapas ativas), totais encerrados (`GANHO`, `PERDIDO`) e taxa de conversão (`Ganhos / Total encerrados`), com isolamento automático de carteira para `VENDEDOR` (**RN01**).