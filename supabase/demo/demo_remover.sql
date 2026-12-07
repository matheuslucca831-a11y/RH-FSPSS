-- =====================================================================
-- SIGER RH | Remove os DADOS DE DEMONSTRAÇÃO (matrícula começando com "demo")
-- Apaga os pedidos deles (com assinaturas e histórico) e os acessos.
-- =====================================================================
do $$
declare ids uuid[] := array(select id from public.perfis where matricula like 'demo%');
begin
  alter table public.assinaturas disable trigger user;
  alter table public.solicitacoes disable trigger user;
  alter table public.historico disable trigger user;
  delete from public.historico where solicitacao_id in (select id from public.solicitacoes where solicitante_id = any(ids));
  delete from public.assinaturas where solicitacao_id in (select id from public.solicitacoes where solicitante_id = any(ids));
  delete from public.solicitacoes where solicitante_id = any(ids);
  alter table public.solicitacoes enable trigger user;
  alter table public.historico enable trigger user;
  alter table public.assinaturas enable trigger user;
  delete from public.supervisao where supervisor_id = any(ids);
  delete from public.ausencias where perfil_id = any(ids);
  delete from public.autorizacoes_assinatura where perfil_id = any(ids);
  delete from public.tentativas_senha where perfil_id = any(ids);
  delete from public.perfis where id = any(ids);
  delete from auth.users where id = any(ids);
end $$;
