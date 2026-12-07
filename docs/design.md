# Design System e Padrões de Frontend — MS² CRM (MVP)

## 1. Tokens Visuais (CSS Variables em `src/index.css`)
Nunca utilize cores hexadecimais hardcoded nos componentes; utilize sempre as variáveis semânticas:
- `--bg-app: #0F172A` (fundo principal da aplicação)
- `--bg-surface: #12141c` (cards, sidebar, modais e colunas do Kanban)
- `--bg-elevated: #1e2233` (hover de linhas, inputs e cabeçalhos de tabela)
- `--color-primary: #1e90ff` (ações principais, botões primários)
- `--color-accent: #18dcff` (destaques ativos, links, indicadores de foco)
- `--color-secondary: #3742fa` (badges de perfil Gestor e estados secundários)
- `--text-primary: #F8FAFC` | `--text-secondary: #94A3B8`
- `--color-success: #10B981` (`GANHO`) | `--color-danger: #EF4444` (`PERDIDO` / erros) | `--color-warning: #F59E0B` (`NEGOCIACAO`)

## 2. Tipografia e Layout
- **Fontes:** `Inter` para interface e textos; `JetBrains Mono` para valores monetários (`R$`), datas e métricas.
- **Estrutura de Shell:** Sidebar fixa à esquerda (`240px`, colapsável em mobile) com navegação por perfil (`Dashboard`, `Funil Kanban`, `Leads`, `Equipe` apenas para `GESTOR`), cartão do usuário e ação `Sair` no rodapé do `AppShell`, + área principal com cabeçalho de contexto e conteúdo fluido.
- **Guarda de Rotas (`src/components/auth/ProtectedRoute.tsx`):** `ProtectedRoute` protege o shell autenticado redirecionando sessões inválidas/ausentes para `/login`; `RoleRoute` restringe rotas exclusivas por perfil (ex.: `/equipe` apenas para `GESTOR`).

## 3. Inventário Fechado de Componentes (`src/components/ui/`)
É **proibido** usar `<button>`, `<input>`, `<select>`, `<textarea>` ou `<table>` estilizados diretamente dentro de `src/pages/`. Toda tela deve compor exclusivamente a partir destes componentes base:
- **`Button`:** Variantes `primary`, `secondary`, `ghost` e `danger`; suporte obrigatório a estado `isLoading` (desabilita clique e exibe spinner).
- **`Input`, `Textarea` e `Select`:** Label acoplada, mensagem de erro de validação abaixo do campo e foco padronizado com `--color-accent`.
- **`Badge`:** Cores semânticas mapeadas para etapas do funil (`NOVO`, `QUALIFICADO`, `PROPOSTA_ENVIADA`, `NEGOCIACAO`, `GANHO`, `PERDIDO`), tipos de interação (`LIGACAO`, `WHATSAPP`, `EMAIL`, `REUNIAO`, `NOTA`) e perfis (`GESTOR`, `VENDEDOR`).
- **`Modal`:** Overlay escuro com fechamento por `Esc`, usado para criação/edição de lead, transferência de carteira e justificativa obrigatória de perda (`RN03`).
- **`Drawer`:** Painel lateral direito (`max-w-2xl` em desktop no tamanho padrão `lg`) sobre backdrop translúcido (`--drawer-backdrop`, ~42% de opacidade com `backdrop-blur-[2px]`) que preserva a visibilidade do Kanban/tabela ao fundo, borda esquerda semântica reforçada (`--border-strong`) com `shadow-2xl`, fechamento por clique no backdrop, tecla `Esc` ou botão fechar, e rolagem independente apenas no corpo interno, usado para exibir os detalhes do lead e a timeline cronológica unificada (`LeadDetailDrawer`).
- **`DataTable`:** Tabela genérica tipada (`<T>`) com estados embutidos de *loading* (skeleton), lista vazia e ações por linha.
- **`LeadCard`:** Card compacto do Kanban exibindo nome, empresa, valor estimado formatado em BRL, responsável (visível apenas para `GESTOR`), motivo de perda quando `PERDIDO` e botões rápidos de histórico/detalhes, avanço/retrocesso, fechamento (`Ganho`/`Perdido`), reabertura (`GESTOR`) e exclusão (`GESTOR` em `NOVO`).
- **`Toast`:** Banner de notificação/feedback em `src/components/ui/Toast.tsx` com variantes `success`, `danger` e `info`, usando variáveis CSS semânticas e botão opcional de fechamento (`Button`), exibindo retornos de mutações e erros da API.

## 4. Regras de UX e Estados Obrigatórios
- **Feedback de Requisição:** Toda mutação (`POST`, `PATCH`, `DELETE`) deve exibir feedback visual (toast de sucesso ou mensagem clara de erro vinda da API) e bloquear duplo envio.
- **Zero Tela Branca:** Toda listagem deve tratar explicitamente três estados: `loading`, `error` (com botão de tentar novamente) e `empty` (mensagem orientativa).
- **Travas Visuais de Negócio:** Se `lead.stage` for `GANHO` ou `PERDIDO`, ocultar controles de edição para `VENDEDOR` e exibir o botão de reabertura apenas para `GESTOR` (`RN04`). Exibir botão de excluir lead apenas para `GESTOR` quando `stage === 'NOVO'` (`RN06`).