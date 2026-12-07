-- =====================================================================
-- SIGER RH | FSPSS
-- 014_requisicao_e_transferencia.sql
--   * Novo tipo de pedido: Requisição geral (pedidos diversos), com o que se
--     precisa escrito na justificativa (obrigatória). Sem data: vale a do envio.
--   * Transferência de lotação: quem pede não escolhe a data de início; fica a
--     data do envio (a data efetiva é decidida por quem aprova).
-- Rodar depois do 013. Pode rodar de novo sem problema.
-- =====================================================================

alter table public.solicitacoes drop constraint if exists solicitacoes_categoria_check;
alter table public.solicitacoes add constraint solicitacoes_categoria_check check (categoria in
  ('ponto','folga','ferias','cancelamento','saida','estagio','transferencia','requisicao'));

alter table public.solicitacoes drop constraint if exists tipo_por_categoria_ck;
alter table public.solicitacoes add constraint tipo_por_categoria_ck check (
     (categoria = 'ponto' and tipo in ('Esquecimento','Atestado','Erro no relógio','Outros'))
  or (categoria = 'folga' and tipo in ('Banco de horas','Folga abonada (Art. 56, XII)','Serviço eleitoral (TRE)','Campanha de vacinação',
                                       'Abono natalício (Art. 56, X)','Outros'))
  or (categoria = 'ferias' and tipo = 'Férias')
  or (categoria = 'cancelamento' and tipo in ('Cancelamento de folga','Cancelamento de férias'))
  or (categoria = 'saida' and tipo = 'Saída antecipada')
  or (categoria = 'estagio' and tipo = 'Solicitação de estágio')
  or (categoria = 'transferencia' and tipo = 'Transferência de lotação')
  or (categoria = 'requisicao' and tipo in ('Declaração ou documento','Mudança de escala ou horário','Atualização de cadastro','Material ou equipamento','Outros')));

-- Roda antes de solicitacoes_insert (ordem alfabética): datas e justificativa
create or replace function public.tg_solicitacao_datas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.categoria in ('transferencia','requisicao') then
    new.data_inicio := hoje();
    new.data_fim := new.data_inicio;
  end if;
  if new.categoria = 'requisicao' and nullif(trim(new.justificativa), '') is null then
    raise exception 'Escreva na justificativa o que você precisa';
  end if;
  return new;
end $$;
drop trigger if exists solicitacoes_datas on public.solicitacoes;
create trigger solicitacoes_datas before insert on public.solicitacoes
  for each row execute function public.tg_solicitacao_datas();

-- Caminho próprio para Requisição geral nos fluxos
create or replace function public.validar_rotas(p jsonb) returns void
language plpgsql stable security definer set search_path = public as $$
declare k text; c jsonb; e jsonb; v jsonb;
begin
  if jsonb_typeof(p) <> 'object' or p->'padrao' is null then raise exception 'O modelo precisa ter um caminho padrão'; end if;
  for k, c in select * from jsonb_each(p) loop
    if k <> 'padrao' and k not in ('ponto','folga','ferias','cancelamento','saida','estagio','transferencia','requisicao') then
      raise exception 'Tipo de pedido desconhecido: %', k;
    end if;
    if jsonb_typeof(c) <> 'array' or jsonb_array_length(c) not between 1 and 6 then
      raise exception 'Cada caminho precisa ter de 1 a 6 etapas';
    end if;
    for e in select * from jsonb_array_elements(c) loop
      if length(coalesce(trim(e->>'nome'), '')) not between 1 and 60 then raise exception 'Dê um nome a cada etapa'; end if;
      if coalesce(e->>'regra', '') not in ('todos','um') then raise exception 'Regra da etapa inválida'; end if;
      if jsonb_typeof(e->'vagas') <> 'array' or jsonb_array_length(e->'vagas') not between 1 and 8 then
        raise exception 'A etapa "%" precisa de 1 a 8 assinantes', e->>'nome';
      end if;
      for v in select * from jsonb_array_elements(e->'vagas') union all select e->'substituto' where jsonb_typeof(e->'substituto') = 'object' loop
        if v->>'tipo' = 'unidade' and v->>'valor' in ('enfermeiro','gerente','supervisor') then null;
        elsif v->>'tipo' = 'papel' and v->>'valor' in ('enfermeiro','gerente','supervisor','coordenacao','diretor','rh','direcao') then null;
        elsif v->>'tipo' = 'cargo' and length(trim(coalesce(v->>'valor', ''))) between 2 and 120 then null;
        elsif v->>'tipo' = 'pessoa' and exists (select 1 from perfis where id::text = v->>'valor') then null;
        else raise exception 'Assinante inválido na etapa "%"', e->>'nome';
        end if;
      end loop;
    end loop;
  end loop;
end $$;
