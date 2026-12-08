-- 002: campos do RSVP (acompanhantes, restrição alimentar, mensagem)
-- por convidado. Aplicar no D1 ao vivo após o merge (a tabela já existe
-- em produção sem essas colunas; schema.sql já as inclui para bancos novos).
ALTER TABLE convidados ADD COLUMN acompanhantes INTEGER NOT NULL DEFAULT 0 CHECK (acompanhantes BETWEEN 0 AND 10);
ALTER TABLE convidados ADD COLUMN restricao TEXT NOT NULL DEFAULT '';
ALTER TABLE convidados ADD COLUMN mensagem TEXT NOT NULL DEFAULT '';
