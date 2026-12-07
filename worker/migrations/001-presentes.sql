-- 001: lista de presentes (foto, descrição, categoria) por convite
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
