# Especificação de Requisitos — MS² CRM (MVP)

## 1. Visão Geral e Fronteiras de Escopo
Sistema web monotenant de gestão de leads e funil de vendas para equipes comerciais enxutas.

### O que ENTRA no MVP
- Autenticação e controle de acesso por perfil (`Gestor` e `Vendedor`).
- Cadastro, edição e distribuição de leads.
- Movimentação de leads em um funil de vendas (visão lista e Kanban).
- Registro cronológico de interações comerciais por lead.
- Fechamento de oportunidade (`Ganho` ou `Perdido`) e indicadores básicos de conversão.

### O que FICA FORA do MVP (Não implementar)
- Arquitetura multi-tenant (múltiplas empresas/organizações).
- Disparo automático de e-mails, integração nativa com WhatsApp ou telefonia.
- Módulo financeiro, faturamento ou emissão de notas.
- Criação dinâmica de colunas personalizadas no Kanban.

---

## 2. Atores do Sistema
- **Gestor:** Administra os usuários da equipe, visualiza todos os leads da operação, redistribui leads entre vendedores e acompanha métricas consolidadas do funil.
- **Vendedor:** Gerencia exclusivamente os leads atribuídos a si, registra interações de atendimento e atualiza o avanço no funil até o fechamento.

---

## 3. Requisitos Funcionais (RF)
- **RF01 — Autenticação:** O sistema deve autenticar usuários via e-mail e senha, emitindo token de sessão com identificação de perfil (`role`).
- **RF02 — Gestão de Equipe (Gestor):** O Gestor deve poder cadastrar, listar, editar e ativar/inativar usuários do perfil `Vendedor`.
- **RF03 — Cadastro de Lead:** O sistema deve permitir cadastrar um lead contendo nome, empresa (opcional), e-mail, telefone, origem do lead e valor estimado do negócio.
- **RF04 — Atribuição de Lead:** Todo lead deve estar vinculado a um único responsável. O Gestor pode transferir leads entre vendedores; o Vendedor só cria leads atribuídos a si mesmo.
- **RF05 — Movimentação no Funil:** O usuário autorizado deve poder avançar ou retroceder um lead entre as etapas ativas do funil.
- **RF06 — Histórico de Interações:** O usuário deve poder registrar interações vinculadas ao lead, informando tipo (`Ligação`, `WhatsApp`, `E-mail`, `Reunião`, `Nota`) e descrição.
- **RF07 — Encerramento de Lead (Ganho/Perdido):** O usuário deve poder marcar um lead como `Ganho` ou `Perdido`, registrando a data de fechamento.
- **RF08 — Painel de Métricas:** O sistema deve exibir total de leads por etapa, valor total em negociação e taxa de conversão (`Ganhos / Total encerrados`), filtrados pelo escopo do ator.
- **RF09 — Exclusão de Cadastro Indevido:** O sistema deve permitir a exclusão física (`hard delete`) de um lead apenas para correção de cadastros errados ou duplicados.

---

## 4. Requisitos Não Funcionais (RNF)
- **RNF01 — Stack Tecnológica:** Backend em Node.js, Express e TypeScript com banco relacional MySQL; Frontend em React, TypeScript e Tailwind CSS.
- **RNF02 — Segurança e Autorização:** Senhas armazenadas com hash seguro (`bcrypt`); rotas protegidas por JWT e validação estrita de propriedade do recurso no backend (um vendedor não pode acessar IDs de leads de outro vendedor via API).
- **RNF03 — Rastreabilidade:** Toda mudança de etapa no funil deve gerar automaticamente um registro no histórico do lead informando quem alterou, a etapa anterior, a nova etapa e o timestamp.
- **RNF04 — Integridade Transacional:** Operações que alteram estado do lead e gravam log de auditoria devem ocorrer dentro de transações no banco de dados.
- **RNF05 — Usabilidade:** Interface responsiva em Dark Mode, com feedback visual imediato nas movimentações do funil.
- **RN06 — Restrição de Hard Delete:** Apenas o perfil `Gestor` pode excluir fisicamente um lead, e exclusivamente enquanto o lead estiver na etapa `Novo`. Leads que já avançaram no funil ou foram encerrados não podem ser excluídos.

---

## 5. Regras de Negócio (RN)
- **RN01 — Isolamento de Carteira:** O `Vendedor` só lista, visualiza e edita leads cujo `owner_id` seja o seu próprio ID. O `Gestor` tem visibilidade irrestrita.
- **RN02 — Etapas Fixas do Funil:** O funil do MVP possui 6 etapas fixas: `Novo`, `Qualificado`, `Proposta Enviada`, `Negociação`, `Ganho` e `Perdido`.
- **RN03 — Motivo de Perda Obrigatório:** Um lead só pode ser movido para a etapa `Perdido` se o usuário informar um motivo de perda válido (ex.: *Preço*, *Concorrência*, *Sem orçamento*, *Sem retorno*).
- **RN04 — Bloqueio Pós-Encerramento:** Leads nas etapas `Ganho` ou `Perdido` tornam-se somente leitura para edição de dados comerciais. Apenas o `Gestor` pode reabrir um lead encerrado retornando-o para `Negociação`.
- **RN05 — Imutabilidade do Histórico:** Registros de interação e logs de movimentação não podem ser editados ou excluídos por nenhum perfil, garantindo trilha de auditoria.