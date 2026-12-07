-- =====================================================================
-- SIGER RH | FSPSS
-- 015_requisicao_assunto_livre.sql: na Requisição geral, o assunto é escrito
-- por quem pede (sem lista fixa). Fica no campo tipo (3 a 120 letras).
-- Os detalhes (justificativa) passam a ser opcionais.
-- Rodar depois do 014. Pode rodar de novo sem problema.
-- =====================================================================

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
  or (categoria = 'requisicao' and length(trim(tipo)) between 3 and 120));

create or replace function public.tg_solicitacao_datas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.categoria in ('transferencia','requisicao') then
    new.data_inicio := hoje();
    new.data_fim := new.data_inicio;
  end if;
  if new.categoria = 'requisicao' then
    new.tipo := trim(new.tipo);
    -- palavras com regra própria em outros pedidos (atestado exige anexo etc.)
    if lower(new.tipo) in ('atestado','outros','serviço eleitoral (tre)') then new.tipo := 'Requisição: ' || new.tipo; end if;
    if length(coalesce(new.tipo, '')) < 3 then raise exception 'Escreva o assunto da requisição'; end if;
  end if;
  return new;
end $$;
