-- MARKYS Convites Interativos — esquema D1 (Etapa 3)
-- Entidades conforme docs/PLANO.md. Timestamps ISO-8601 (UTC) via strftime.

CREATE TABLE IF NOT EXISTS templates (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  slug           TEXT NOT NULL UNIQUE,
  nome           TEXT NOT NULL,
  categoria      TEXT NOT NULL,
  recursos       TEXT NOT NULL DEFAULT '[]',   -- JSON: lista de recursos do modelo
  video_url      TEXT,
  capa           TEXT,
  status         TEXT NOT NULL DEFAULT 'ativo', -- ativo | inativo
  preco_centavos INTEGER NOT NULL DEFAULT 0,
  versao         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS pedidos (
  id             TEXT PRIMARY KEY,              -- aleatório, não sequencial
  template_id    INTEGER NOT NULL REFERENCES templates(id),
  email_entrega  TEXT NOT NULL,
  situacao       TEXT NOT NULL DEFAULT 'aguardando_pagamento',
  valor_centavos INTEGER NOT NULL DEFAULT 0,
  nome_cliente   TEXT NOT NULL DEFAULT '',
  telefone       TEXT NOT NULL DEFAULT '',
  dados          TEXT NOT NULL DEFAULT '',
  criado_em      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  confirmado_em  TEXT
);

CREATE TABLE IF NOT EXISTS pagamentos (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id           TEXT NOT NULL REFERENCES pedidos(id),
  provedor            TEXT NOT NULL,
  referencia_externa  TEXT,
  estado              TEXT NOT NULL DEFAULT 'pendente',
  evento_recebido_em  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS convites (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id     TEXT REFERENCES pedidos(id),    -- nullable: admin pode criar direto
  template_id   INTEGER NOT NULL REFERENCES templates(id),
  slug_publico  TEXT NOT NULL UNIQUE,
  dados_json    TEXT NOT NULL DEFAULT '{}',
  estado        TEXT NOT NULL DEFAULT 'publicado', -- publicado | rascunho
  criado_em     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  publicado_em  TEXT
);

CREATE TABLE IF NOT EXISTS acessos_edicao (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  convite_id  INTEGER NOT NULL REFERENCES convites(id),
  token_hash  TEXT NOT NULL UNIQUE,             -- SHA-256 hex; o token cru nunca é gravado
  criado_em   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expiracao   TEXT,
  revogado_em TEXT
);

CREATE TABLE IF NOT EXISTS convidados (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  convite_id    INTEGER NOT NULL REFERENCES convites(id),
  nome          TEXT NOT NULL,
  resposta      TEXT NOT NULL CHECK (resposta IN ('sim','nao')),
  acompanhantes INTEGER NOT NULL DEFAULT 0 CHECK (acompanhantes BETWEEN 0 AND 10),
  restricao     TEXT NOT NULL DEFAULT '',
  mensagem      TEXT NOT NULL DEFAULT '',
  criado_em     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_pedidos_criado_em     ON pedidos(criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_pagamentos_pedido     ON pagamentos(pedido_id);
CREATE INDEX IF NOT EXISTS idx_convites_template     ON convites(template_id);
CREATE INDEX IF NOT EXISTS idx_acessos_convite       ON acessos_edicao(convite_id);
CREATE INDEX IF NOT EXISTS idx_convidados_convite    ON convidados(convite_id);

-- Lista de presentes do convite (Etapa 3.5): itens criados pelo cliente
-- depois do pagamento, pelo link de gestão. foto_url é /api/midias/<chave>
-- (R2) ou uma URL externa.
CREATE TABLE IF NOT EXISTS presentes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  convite_id INTEGER NOT NULL REFERENCES convites(id),
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL DEFAULT 'Geral',
  foto_url TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_presentes_convite ON presentes(convite_id);
