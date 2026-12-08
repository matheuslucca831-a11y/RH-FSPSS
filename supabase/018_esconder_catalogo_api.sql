-- =====================================================================
-- SIGER RH | 018: a API deixa de publicar o "catálogo" (OpenAPI) com a lista
-- de tabelas e funções. Quem abrir /rest/v1/ não vê mais o mapa do banco.
-- (A página "API Docs" do painel do Supabase deixa de listar as tabelas; o site não usa isso.)
-- =====================================================================
alter role authenticator set pgrst.openapi_mode = 'disabled';
notify pgrst, 'reload config';
