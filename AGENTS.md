# AGENTS.md — MS² CRM (MVP)

## 1. Stack e Estrutura
- **Monorepo:** `/backend` (Node.js, Express, TypeScript, `mysql2/promise`), `/frontend` (React, Vite, TypeScript, Tailwind CSS) e `/docs`.
- **Banco de Dados:** MySQL 8+ com SQL explícito (proibido uso de ORM como Prisma ou Sequelize).

## 2. Comandos de Verificação
- **Backend:** `cd backend && npm run build && npm run lint`
- **Frontend:** `cd frontend && npm run build && npm run lint`

## 3. Regras Arquiteturais e Convenções
- **Fluxo em Camadas (`/backend/src`):** Respeite estritamente a direção:
  `routes` → `controllers` → `services` → `repositories` → MySQL.
  - Proibido escrever queries SQL fora de `repositories`.
  - Proibido colocar regras de negócio ou controle de transação dentro de `controllers`.
- **Centralização de Rotas:** Todo arquivo `*.routes.ts` deve ser registrado obrigatoriamente em `backend/src/routes/index.ts`.
- **Nomenclatura e Tipagem:**
  - `camelCase` para variáveis, funções e propriedades TypeScript; `PascalCase` para interfaces, DTOs, classes e componentes React.
  - `snake_case` exclusivo nas tabelas e colunas do MySQL; a conversão para `camelCase` deve ocorrer dentro dos `repositories`.
  - Proibido usar `any` no TypeScript.
- **Design System (Frontend):** Dark Mode obrigatório com fundos slate (`#0F172A`, `#12141c`, `#1e2233`) e acentos azul/ciano (`#1e90ff`, `#18dcff`, `#3742fa`) via variáveis CSS semânticas.
- **Componentes UI (Frontend):** Proibido criar estilos ad-hoc para botões, inputs, tabelas e modais nas páginas; reutilize exclusivamente os componentes de `frontend/src/components/ui/`.

## 4. Progressive Disclosure (Leitura Sob Demanda)
- **Antes de implementar regras de negócio ou validações de perfil:** leia `docs/requirements.md`.
- **Antes de criar endpoints, middlewares ou transições de funil:** leia `docs/architecture.md`.
- **Antes de escrever SQL, DDL ou transações:** leia `docs/database.md`.
- **Antes de criar ou alterar componentes, layouts ou páginas React:** leia `docs/design.md`.
- **Ao concluir uma entrega:** atualize `docs/architecture.md` caso algum contrato de rota ou fluxo tenha sofrido ajuste.
- **Ao concluir uma entrega:** atualize `docs/design.md` caso algum compnente novo tenha sido criado no frontend


## 5. Limites de Autonomia
- **Sempre faça:** Execute `npm run build` no pacote modificado para validar tipagem e revise o `git diff` antes de concluir.
- **Pergunte antes:** Instalar novas dependências (`npm install`), alterar o schema SQL de `docs/database.md` ou modificar contratos de API existentes.
- **Nunca faça:** Ler, exibir ou commitar arquivos `.env`, expor credenciais ou implementar `DELETE` de leads sem validar `role === 'GESTOR'` e `stage === 'NOVO'` (RN06).