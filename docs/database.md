# Modelagem de Dados — MS² CRM (MySQL 8+)

## 1. Convenções de Banco
- Tabelas e colunas em `snake_case`, plural para tabelas.
- Chaves primárias inteiras auto-incrementais (`INT UNSIGNED AUTO_INCREMENT`).
- Valores monetários em `DECIMAL(12, 2)` (nunca `FLOAT` ou `DOUBLE`).
- Timestamps em UTC (`TIMESTAMP DEFAULT CURRENT_TIMESTAMP`).

## 2. Schema DDL

```sql
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('GESTOR', 'VENDEDOR') NOT NULL DEFAULT 'VENDEDOR',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE leads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  company VARCHAR(120) NULL,
  email VARCHAR(150) NULL,
  phone VARCHAR(30) NOT NULL,
  source VARCHAR(60) NOT NULL,
  estimated_value DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  stage ENUM(
    'NOVO',
    'QUALIFICADO',
    'PROPOSTA_ENVIADA',
    'NEGOCIACAO',
    'GANHO',
    'PERDIDO'
  ) NOT NULL DEFAULT 'NOVO',
  loss_reason VARCHAR(100) NULL,
  closed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leads_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_leads_owner_stage (owner_id, stage),
  INDEX idx_leads_stage (stage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE lead_interactions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  type ENUM('LIGACAO', 'WHATSAPP', 'EMAIL', 'REUNIAO', 'NOTA') NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_interactions_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_interactions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_interactions_lead_created (lead_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE lead_stage_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  changed_by INT UNSIGNED NOT NULL,
  from_stage VARCHAR(30) NULL,
  to_stage VARCHAR(30) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_history_lead_created (lead_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 3. Regras de Integridade Referencial
- **`users` → `leads` / `interactions` / `history` (`ON DELETE RESTRICT`):** Usuários nunca são excluídos fisicamente do banco (apenas inativados via `is_active = FALSE` no RF02) para não quebrar a autoria histórica.
- **`leads` → `interactions` / `history` (`ON DELETE CASCADE`):** Permite a limpeza automática de registros filhos exclusivamente quando a camada de serviço autorizar o `hard delete` de um lead em etapa `NOVO` (RN06).