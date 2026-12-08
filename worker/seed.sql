-- MARKYS Convites Interativos — carga inicial de templates (Etapa 3)
-- Nomes, categorias e capas coerentes com o catálogo (app.js na raiz).
--
-- ATENÇÃO: preco_centavos = 0 é PLACEHOLDER. Os preços reais devem ser
-- definidos pelo administrador (painel admin ou PUT /api/admin/templates/:slug)
-- antes da Etapa 4 (checkout). Não vender com preço 0.

INSERT OR IGNORE INTO templates (slug, nome, categoria, recursos, video_url, capa, status, preco_centavos, versao) VALUES
  ('floresta-encantada', 'Floresta Encantada', '15 anos',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/floresta-encantada.webp', 'ativo', 0, 1),
  ('jardim-dos-sonhos', 'Jardim dos Sonhos', 'casamento',
   '["envelope","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/jardim-dos-sonhos.webp', 'ativo', 0, 1),
  ('princesa-real', 'Princesa Real', '15 anos',
   '["envelope","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/princesa-real.webp', 'ativo', 0, 1),
  ('noite-encantada', 'Noite Encantada', '15 anos',
   '["envelope","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/noite-encantada.webp', 'ativo', 0, 1),
  ('amor-eterno', 'Amor Eterno', 'casamento',
   '["envelope","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/amor-eterno.webp', 'ativo', 0, 1),
  ('black-and-gold', 'Black & Gold', 'aniversário',
   '["envelope","contagem","rsvp","mapa","presentes","pix","manual","traje","musica","compartilhar"]',
   NULL, 'assets/capas/black-and-gold.webp', 'ativo', 0, 1),
  ('catedral-eterna', 'Catedral do Amor', 'casamento',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/catedral-eterna.webp', 'ativo', 5000, 1),
  ('rose-chic', 'Rosé Chic', 'aniversário',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/rose-chic.webp', 'ativo', 5000, 1),
  ('anos-20-dourado', 'Anos 20 Dourado', 'aniversário',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/anos-20-dourado.webp', 'ativo', 5000, 1),
  ('mundo-gamer', 'Mundo Gamer', 'aniversário',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/mundo-gamer.webp', 'ativo', 5000, 1),
  ('mundo-blox', 'Mundo Blox', 'aniversário',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/mundo-blox.webp', 'ativo', 5000, 1),
  ('circo-magico', 'Circo Mágico', 'aniversário',
   '["envelope","video","contagem","rsvp","mapa","presentes","pix","manual","traje","musica"]',
   NULL, 'assets/capas/circo-magico.webp', 'ativo', 5000, 1);
