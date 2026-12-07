# MS² CRM — Funil Comercial (MVP v1.0)

Sistema CRM web para gestão de carteira de leads, funil comercial em Kanban, histórico imutável de interações e métricas de conversão.

Além de ser um produto funcional, este repositório é um estudo prático de **Spec-Driven Development** e **Context Engineering**: todo o desenvolvimento foi conduzido a partir de especificações formais (`/docs`) e regras arquiteturais explícitas (`AGENTS.md`), garantindo consistência entre banco de dados, API e interface.

---

## Principais Funcionalidades

- **Autenticação e Controle de Acesso (RBAC):** Login stateless via JWT + `bcrypt` com dois perfis (`GESTOR` e `VENDEDOR`) e proteção de rotas no backend e frontend.
- **Gestão de Equipe:** Cadastro e ativação/inativação de vendedores exclusivo para `GESTOR`, preservando integridade histórica sem exclusão física de usuários.
- **Carteira de Leads com Isolamento (RN01):** Vendedores acessam e manipulam apenas os próprios leads; gestores visualizam toda a operação, transferem carteiras e filtram por responsável.
- **Funil Kanban & Máquina de Estados:** 6 etapas fixas (`NOVO`, `QUALIFICADO`, `PROPOSTA_ENVIADA`, `NEGOCIACAO`, `GANHO`, `PERDIDO`), transições validadas no backend, justificativa obrigatória em perdas (`RN03`), bloqueio de edição após encerramento com reabertura restrita ao gestor (`RN04`), exclusão física permitida apenas em `NOVO` (`RN06`) e log transacional em `lead_stage_history`.
- **Timeline Unificada e Imutável:** Drawer lateral com registro permanente de interações comerciais (`LIGACAO`, `WHATSAPP`, `EMAIL`, `REUNIAO`, `NOTA`) intercalado cronologicamente com as movimentações de etapa.
- **Painel de Métricas:** Agregações calculadas diretamente no MySQL exibindo total por etapa, valor em pipeline ativo, receita fechada, perdas e taxa de conversão no escopo do usuário autenticado.

---

## Arquitetura e Governança

O projeto segue estrutura de **monorepo** com backend em camadas estritamente unidirecionais e SQL explícito (sem ORM):

```text
routes → controllers → services → repositories → MySQL 8+
```

```text
ms2-crm/
├── AGENTS.md                 # Regras de governança e progressive disclosure para agentes
├── docs/
│   ├── requirements.md       # Requisitos funcionais, não funcionais e regras de negócio
│   ├── architecture.md       # Camadas, máquina de estados (Mermaid) e contratos da API
│   ├── database.md           # Modelagem relacional e DDL MySQL
│   └── design.md             # Tokens visuais (Dark Mode) e inventário fechado de UI
├── backend/                  # API REST (Node.js, Express, TypeScript strict, mysql2)
└── frontend/                 # SPA (React, Vite, TypeScript strict, Tailwind CSS v4)
```

### Decisões Técnicas de Destaque
- **Zero ORM:** Queries SQL explícitas isoladas em `backend/src/repositories/`, responsáveis pelo mapeamento `snake_case` → `camelCase` e conversão de `DECIMAL(12, 2)`.
- **Atomicidade:** Criação de leads e movimentação de etapas executadas em transações (`beginTransaction` / `commit` / `rollback`) garantindo sincronia entre `leads` e `lead_stage_history`.
- **Design System Fechado:** Páginas React compostas exclusivamente por componentes reutilizáveis de `frontend/src/components/ui/` (`Button`, `Input`, `Select`, `Textarea`, `Badge`, `Modal`, `Drawer`, `DataTable`, `LeadCard`, `Toast`) e tokens CSS semânticos.

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Backend** | Node.js, Express, TypeScript (`strict`), `mysql2/promise`, `jsonwebtoken`, `bcrypt`, ESLint |
| **Frontend** | React, Vite, TypeScript (`strict`), React Router, Tailwind CSS v4, ESLint |
| **Banco de Dados** | MySQL 8+ (InnoDB, `utf8mb4`) |

---

## Como Executar Localmente

### Pré-requisitos
- Node.js 20+
- MySQL 8+ em execução

### 1. Clonar o repositório e criar o banco
```bash
git clone [https://github.com/marcelologan/ms2-crm.git](https://github.com/marcelologan/ms2-crm.git)
cd ms2-crm
```

Crie o banco de dados no MySQL:
```sql
CREATE DATABASE ms2_crm CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configurar e iniciar o Backend
```bash
cd backend
cp .env.example .env
```

Edite `backend/.env` com as credenciais do seu MySQL, chave `JWT_SECRET` e dados do gestor inicial (`SEED_GESTOR_*`). Em seguida, instale as dependências, crie as tabelas/seed e suba o servidor:

```bash
npm install
npm run seed
npm run dev
```

O comando `npm run seed` é idempotente: cria as tabelas (`users`, `leads`, `lead_interactions`, `lead_stage_history`) caso não existam e cadastra o usuário `GESTOR` inicial (padrão `gestor@ms2crm.local` com a senha definida no `.env`).

Valide a conexão acessando `GET http://localhost:3333/api/health`.

### 3. Configurar e iniciar o Frontend
Em outro terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Acesse a aplicação no endereço exibido pelo Vite (padrão `http://localhost:5173`).

### 4. Validação de Build e Lint
```bash
# Backend
cd backend && npm run build && npm run lint

# Frontend
cd frontend && npm run build && npm run lint
```

---

## Roadmap — v2.0

Evoluções mapeadas após o uso prático da v1.0:

- [ ] **Refatoração para Casos de Uso:** Desmembrar `lead.service.ts` em casos de uso isolados (`useCases/leads/`).
- [ ] **Suíte Permanente de Testes:** Migrar as verificações pontuais para testes automatizados persistentes (`node:test`).
- [ ] **Renegociação de Valor no Funil:** Edição de `estimated_value` direto no Drawer com registro automático do antes/depois na timeline.
- [ ] **Alçada de Desconto e Escalonamento:** Fluxo de solicitação/aprovação de desconto pelo `GESTOR` e sinalização de leads aguardando apoio gerencial.
- [ ] **Motivos de Perda Padronizados:** Substituir texto livre por catálogo controlado para relatórios de causa de perda no Dashboard.

---

## Autor

Desenvolvido por **Marcelo Souza** — [MS² Ensino & Tecnologia](https://ms2ensino.com.br)