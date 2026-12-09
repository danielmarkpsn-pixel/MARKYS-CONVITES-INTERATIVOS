-- 003: pedido guarda nome/telefone do comprador e os dados do convite
-- (só texto) para o admin ver no banco de pedidos. Aplicar no D1 ao
-- vivo após o merge (a tabela já existe em produção sem essas colunas;
-- schema.sql já as inclui para bancos novos).
ALTER TABLE pedidos ADD COLUMN nome_cliente TEXT NOT NULL DEFAULT '';
ALTER TABLE pedidos ADD COLUMN telefone TEXT NOT NULL DEFAULT '';
ALTER TABLE pedidos ADD COLUMN dados TEXT NOT NULL DEFAULT '';
