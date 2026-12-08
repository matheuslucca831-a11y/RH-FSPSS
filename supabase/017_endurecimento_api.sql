-- =====================================================================
-- SIGER RH | 017: endurecimento da API
-- 1. Só ficam na API (schema public) as funções que o site e as Edge Functions chamam.
--    Todas as outras (regras internas, gatilhos, funções antigas) vão para o schema
--    "interno", que o Supabase NÃO publica na internet. As regras de acesso (RLS)
--    continuam funcionando, porque apontam para a função e não para o nome.
-- 2. Toda função passa a ter search_path fixo (inclui "interno").
-- 3. Funções antigas sem uso deixam de poder ser chamadas.
-- =====================================================================

create schema if not exists interno;
revoke all on schema interno from public;
grant usage on schema interno to anon, authenticated, service_role;

do $$
declare
  f record;
  na_api text[] := array[
    -- chamadas pelo site
    'assinar', 'cancelar_solicitacao', 'confirmar_senha', 'dar_baixa', 'desfazer_baixa', 'fila_assinaturas',
    'minha_rota', 'minha_seguranca', 'registrar_ausencia', 'remover_ausencia', 'verificar_documento',
    -- chamada pela Edge Function rh-usuarios
    'encerrar_sessoes',
    -- do próprio Supabase
    'rls_auto_enable'];
begin
  for f in
    select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) args
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
       and p.proname <> all (na_api)
  loop
    execute format('alter function public.%I(%s) set schema interno', f.proname, f.args);
  end loop;
end $$;

-- Funções antigas, substituídas por assinar() e sem uso no site
revoke execute on function interno.decidir_chefia(uuid, boolean, text), interno.decidir_direcao(uuid, boolean, text),
  interno.arquivar_solicitacao(uuid, boolean) from public, anon, authenticated;
-- Funções de gatilho nunca são chamadas direto
do $$
declare f record;
begin
  for f in select p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p
            where p.pronamespace = 'interno'::regnamespace and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function interno.%I(%s) from public, anon, authenticated', f.proname, f.args);
  end loop;
end $$;

-- search_path fixo em todas as funções (public e interno), sempre com "interno"
do $$
declare f record; v_sp text;
begin
  for f in
    select p.oid, n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) args,
           (select substr(c, 13) from unnest(p.proconfig) c where c like 'search_path=%') sp
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'interno') and p.prokind = 'f' and p.proname <> 'rls_auto_enable'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    v_sp := coalesce(f.sp, 'public');
    if v_sp not like '%interno%' then v_sp := v_sp || ', interno'; end if;
    execute format('alter function %I.%I(%s) set search_path = %s', f.nspname, f.proname, f.args, v_sp);
  end loop;
end $$;

-- Funções novas no public não ficam abertas para todos por padrão
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema interno revoke execute on functions from public;
