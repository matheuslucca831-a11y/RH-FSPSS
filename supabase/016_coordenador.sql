-- =====================================================================
-- SIGER RH | FSPSS
-- 016_coordenador.sql: o papel "coordenacao" passa a se chamar
-- Coordenador(a) (há vários coordenadores, não só o de Enfermagem).
-- Só muda o rótulo mostrado; o código do papel continua 'coordenacao'.
-- Pedidos já enviados guardam o rótulo da época (não mudam).
-- Rodar depois do 015. Pode rodar de novo sem problema.
-- =====================================================================

create or replace function public.rotulo_vaga_json(v jsonb) returns text
language sql stable security definer set search_path = public as $$
  select case v->>'tipo'
    when 'unidade' then case v->>'valor' when 'enfermeiro' then 'Enfermeiro responsável da unidade'
                                         when 'gerente' then 'Gerente da unidade'
                                         when 'supervisor' then 'Supervisor da unidade'
                                         else 'Chefia da unidade' end
    when 'papel' then case v->>'valor' when 'direcao' then 'Direção' when 'coordenacao' then 'Coordenador(a)'
                                       when 'diretor' then 'Diretor(a) de área' when 'rh' then 'RH'
                                       when 'supervisor' then 'Supervisor' when 'gerente' then 'Gerente'
                                       when 'enfermeiro' then 'Enfermeiro responsável' else v->>'valor' end
    when 'cargo' then 'Cargo: ' || (v->>'valor')
    when 'pessoa' then coalesce((select nome from perfis where id::text = v->>'valor'), 'Pessoa removida')
    else 'Assinatura' end;
$$;
