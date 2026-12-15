-- =====================================================================
-- SIGER RH | 019: transferência muda a lotação sozinha + limite de esquecimentos
-- 1. Quando o RH dá baixa numa transferência aprovada, a lotação da pessoa muda
--    para a unidade de destino. Se o RH desfizer a baixa, volta para a de origem.
-- 2. Quando a lotação muda (pela transferência ou pela Direção em Usuários),
--    as ausências futuras da pessoa (férias de chefia) passam para a unidade nova.
-- 3. Ocorrência de ponto por esquecimento: no máximo N por mês por pessoa
--    (regulamento: 5), contadas pelo mês da data do esquecimento.
--    Negados e cancelados não contam. A Direção ajusta em Administração › Segurança.
-- =====================================================================

-- 3a. Configuração do limite
alter table public.seguranca_config
  add column if not exists limite_esquecimento_mes int not null default 5
  check (limite_esquecimento_mes between 1 and 31);
grant update (limite_esquecimento_mes) on public.seguranca_config to authenticated;

-- 3b. Bloqueio no envio (roda depois de solicitacoes_insert, que preenche o solicitante)
create or replace function interno.tg_limite_esquecimento() returns trigger
language plpgsql security definer set search_path = public, interno as $$
declare v_lim int; v_usados int;
  meses text[] := array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
begin
  if new.categoria <> 'ponto' or new.tipo <> 'Esquecimento' then return new; end if;
  perform pg_advisory_xact_lock(hashtext('esquecimento:' || new.solicitante_id::text));
  select coalesce(limite_esquecimento_mes, 5) into v_lim from seguranca_config;
  select count(*) into v_usados from solicitacoes
   where solicitante_id = new.solicitante_id and categoria = 'ponto' and tipo = 'Esquecimento'
     and date_trunc('month', data_inicio) = date_trunc('month', new.data_inicio)
     and situacao not in ('Negado', 'Cancelado');
  if v_usados >= coalesce(v_lim, 5) then
    raise exception 'Você já usou as % ocorrências de esquecimento de ponto de %/% (limite do regulamento). Procure a sua chefia',
      v_lim, meses[extract(month from new.data_inicio)::int], extract(year from new.data_inicio)::int;
  end if;
  return new;
end $$;
revoke execute on function interno.tg_limite_esquecimento() from public, anon, authenticated;
drop trigger if exists solicitacoes_limite_esquecimento on public.solicitacoes;
create trigger solicitacoes_limite_esquecimento before insert on public.solicitacoes
  for each row execute function interno.tg_limite_esquecimento();

-- 1. Baixa da transferência muda a lotação (e desfazer a baixa devolve)
create or replace function interno.tg_transferencia_lotacao() returns trigger
language plpgsql security definer set search_path = public, interno as $$
declare v_nome text := (select nome from perfis where id = auth.uid());
begin
  if new.categoria <> 'transferencia' or new.unidade_destino_id is null then return null; end if;
  if old.baixa_em is null and new.baixa_em is not null and new.situacao = 'Aprovado' then
    update perfis set unidade_id = new.unidade_destino_id
     where id = new.solicitante_id and unidade_id is distinct from new.unidade_destino_id;
    if found then
      insert into historico (solicitacao_id, acao, detalhe, usuario_id, usuario_nome)
      values (new.id, 'Lotação alterada automaticamente',
              'De ' || coalesce(new.unidade_nome, 'Sede') || ' para ' || coalesce(new.unidade_destino_nome, 'a unidade de destino'),
              auth.uid(), v_nome);
    end if;
  elsif old.baixa_em is not null and new.baixa_em is null then
    update perfis set unidade_id = new.unidade_id
     where id = new.solicitante_id and unidade_id = new.unidade_destino_id;
    if found then
      insert into historico (solicitacao_id, acao, detalhe, usuario_id, usuario_nome)
      values (new.id, 'Lotação voltou para a unidade de origem', 'Baixa desfeita: de volta para ' || coalesce(new.unidade_nome, 'Sede'),
              auth.uid(), v_nome);
    end if;
  end if;
  return null;
end $$;
revoke execute on function interno.tg_transferencia_lotacao() from public, anon, authenticated;
drop trigger if exists solicitacoes_transferencia_lotacao on public.solicitacoes;
create trigger solicitacoes_transferencia_lotacao after update of baixa_em on public.solicitacoes
  for each row execute function interno.tg_transferencia_lotacao();

-- 2. Lotação mudou: ausências que ainda vão acontecer acompanham a pessoa
create or replace function interno.tg_perfil_lotacao_mudou() returns trigger
language plpgsql security definer set search_path = public, interno as $$
begin
  update ausencias set unidade_id = new.unidade_id
   where perfil_id = new.id and fim >= current_date and unidade_id is distinct from new.unidade_id;
  return null;
end $$;
revoke execute on function interno.tg_perfil_lotacao_mudou() from public, anon, authenticated;
drop trigger if exists perfis_lotacao_mudou on public.perfis;
create trigger perfis_lotacao_mudou after update of unidade_id on public.perfis
  for each row when (old.unidade_id is distinct from new.unidade_id)
  execute function interno.tg_perfil_lotacao_mudou();
