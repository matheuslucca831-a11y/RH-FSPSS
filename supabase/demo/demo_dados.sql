-- =====================================================================
-- SIGER RH | DADOS DE DEMONSTRAÇÃO (fictícios)
-- Pessoas e pedidos inventados para apresentar o sistema. O nome de cada pessoa é o cargo
-- e a unidade (ex.: "Gerente Maresias"), para ficar claro quem é quem na apresentação.
-- Matrículas 1 a 9 e 13 a 17 (10, 11 e 12 já existiam), senha Demo2026.
-- Cada acesso fica marcado como demonstração (raw_app_meta_data.demo = true).
-- Para apagar tudo: demo_remover.sql
-- =====================================================================

create or replace function pg_temp.como(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated', 'aal', 'aal2')::text, false);
  select set_config('request.jwt.claim.sub', p::text, false);
$$;

create or replace function pg_temp.usuario(p_mat text, p_nome text, p_cargo text, p_papel text, p_unidade text, p_fluxo text)
returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid(); v_email text := lower(p_mat) || '@rh12.com';
begin
  select id into v from public.perfis where matricula = p_mat;
  if found then return v; end if;
  v := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
    phone_change, phone_change_token, reauthentication_token, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', v_email, extensions.crypt('Demo2026', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"],"demo":true}', '{"email_verified":true}', now(), now(), '', '', '', '', '', '', '', '', false, false);
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values (v::text, v, jsonb_build_object('sub', v::text, 'email', v_email, 'email_verified', true), 'email', now(), now());
  insert into public.perfis (id, nome, matricula, email, cargo, papel, unidade_id, ativo, deve_trocar_senha, fluxo_id)
  values (v, p_nome, p_mat, v_email, p_cargo, p_papel,
          (select id from public.unidades where nome = p_unidade), true, false,
          (select id from public.fluxos where nome ilike p_fluxo and ativo order by nome limit 1));
  return v;
end $$;

create or replace function pg_temp.pedir(p_quem uuid, p_cat text, p_tipo text, p_ini date, p_fim date, p_just text,
  p_entrada time default null, p_saida time default null, p_destino text default null, p_gozo boolean default false)
returns uuid language plpgsql as $$
declare v uuid;
begin
  perform pg_temp.como(p_quem);
  insert into public.solicitacoes (categoria, tipo, data_inicio, data_fim, justificativa, entrada, saida, unidade_destino_id, gozo_imediato, token_assinatura)
  values (p_cat, p_tipo, p_ini, p_fim, p_just, p_entrada, p_saida,
          (select id from public.unidades where nome = p_destino), p_gozo, public.confirmar_senha('Demo2026'))
  returning id into v;
  return v;
end $$;

create or replace function pg_temp.assina(p_quem uuid, p_pedido uuid, p_aprovar boolean default true, p_obs text default null,
  p_sozinho boolean default false)
returns text language plpgsql as $$
begin
  perform pg_temp.como(p_quem);
  return public.assinar(p_pedido, p_aprovar, p_obs, null, null, p_sozinho, public.confirmar_senha('Demo2026'));
end $$;

do $$
declare
  -- USF Maresias I
  carla uuid; roberto uuid; juliana uuid; pedro uuid; ana uuid; beatriz uuid;
  -- USF Juquehy I
  marcos uuid; fernanda uuid; lucas uuid; patricia uuid;
  -- Gestão
  ricardo uuid; helena uuid; sonia uuid; claudia uuid;
  p uuid;
begin
  carla    := pg_temp.usuario('1', 'Enfermeira Maresias',     'Enfermeira',                'enfermeiro', 'USF Maresias I', '%Enfermeiros%');
  roberto  := pg_temp.usuario('2', 'Gerente Maresias',    'Gerente de Unidade',        'gerente',    'USF Maresias I', '%Gerentes%');
  juliana  := pg_temp.usuario('3', 'Técnica de Enfermagem Maresias',    'Técnica de Enfermagem',     'funcionario','USF Maresias I', '%Cargos gerais%');
  pedro    := pg_temp.usuario('4', 'ACS Maresias',     'Agente Comunitário de Saúde','funcionario','USF Maresias I', '%Cargos gerais%');
  ana      := pg_temp.usuario('5', 'Recepcionista Maresias',         'Recepcionista',             'funcionario','USF Maresias I', '%Cargos gerais%');
  beatriz  := pg_temp.usuario('6', 'Farmacêutica Maresias',    'Farmacêutica',              'funcionario','USF Maresias I', '%Farmácia%');
  marcos   := pg_temp.usuario('7', 'Enfermeiro Juquehy',     'Enfermeiro',                'enfermeiro', 'USF Juquehy I',  '%Enfermeiros%');
  fernanda := pg_temp.usuario('8', 'Gerente Juquehy',   'Gerente de Unidade',        'gerente',    'USF Juquehy I',  '%Gerentes%');
  lucas    := pg_temp.usuario('9', 'Técnico de Enfermagem Juquehy',   'Técnico de Enfermagem',     'funcionario','USF Juquehy I',  '%Cargos gerais%');
  patricia := pg_temp.usuario('13', 'Auxiliar Administrativo Juquehy',   'Auxiliar Administrativo',   'funcionario','USF Juquehy I',  '%Cargos gerais%');
  ricardo  := pg_temp.usuario('14', 'Supervisor',    'Supervisor de Unidades',    'supervisor', null,             'Gestão%');
  helena   := pg_temp.usuario('15', 'Diretora',     'Diretora',                  'direcao',    null,             'Gestão%');
  sonia    := pg_temp.usuario('16', 'Analista de RH',    'Analista de RH',            'rh',         null,             'Gestão%');
  claudia  := pg_temp.usuario('17', 'Coordenadora de Enfermagem',   'Coordenadora de Enfermagem','coordenacao',null,             'Gestão%');

  insert into public.supervisao (supervisor_id, unidade_id)
  select ricardo, id from public.unidades where nome in ('USF Maresias I', 'USF Juquehy I')
  on conflict do nothing;

  if exists (select 1 from public.solicitacoes s join auth.users u on u.id = s.solicitante_id where u.raw_app_meta_data->>'demo' = 'true') then
    raise notice 'Pedidos de demonstração já existem; não criei de novo';
    return;
  end if;

  -- 1) Esquecimento de ponto: ninguém assinou ainda
  p := pg_temp.pedir(juliana, 'ponto', 'Esquecimento', '2026-12-03', '2026-12-03', 'Esqueci de bater a entrada, cheguei às 7h.', '07:00');

  -- 2) Folga banco de horas: Enfermeira já assinou, falta o Gerente
  p := pg_temp.pedir(pedro, 'folga', 'Banco de horas', '2026-12-15', '2026-12-15', 'Compensação das horas da campanha de vacinação.');
  perform pg_temp.assina(carla, p);

  -- 3) Folga: chefia completa, aguardando a Direção
  p := pg_temp.pedir(ana, 'folga', 'Folga abonada (Art. 56, XII)', '2026-12-19', '2026-12-19', null);
  perform pg_temp.assina(carla, p); perform pg_temp.assina(roberto, p);

  -- 4) Férias: aprovadas pela Direção, esperando baixa do RH
  p := pg_temp.pedir(juliana, 'ferias', 'Férias', '2027-01-05', '2027-01-24', null);
  perform pg_temp.assina(carla, p); perform pg_temp.assina(roberto, p); perform pg_temp.assina(helena, p);

  -- 5) Saída antecipada: aguardando o Enfermeiro
  p := pg_temp.pedir(lucas, 'saida', 'Saída antecipada', '2026-12-09', '2026-12-09', 'Consulta médica do meu filho às 16h.', null, '15:30');

  -- 6) Requisição geral: aguardando a chefia
  p := pg_temp.pedir(patricia, 'requisicao', 'Declaração de vínculo', current_date, current_date, 'Preciso para abrir conta no banco.');

  -- 7) Transferência: vai para Coordenação ou Direção
  p := pg_temp.pedir(pedro, 'transferencia', 'Transferência de lotação', current_date, current_date,
                     'Mudei de endereço e moro perto da USF Juquehy.', null, null, 'USF Juquehy I');

  -- 8) Folga negada pelo Gerente
  p := pg_temp.pedir(lucas, 'folga', 'Banco de horas', '2026-12-24', '2026-12-24', 'Véspera de Natal.');
  perform pg_temp.assina(marcos, p);
  perform pg_temp.assina(fernanda, p, false, 'Escala da véspera de Natal já está no mínimo. Vamos combinar outra data.');

  -- 9) Erro no relógio: aprovado e com baixa no RH
  p := pg_temp.pedir(patricia, 'ponto', 'Erro no relógio', '2026-11-28', '2026-11-28', 'O relógio estava desligado de manhã.', '08:00');
  perform pg_temp.assina(marcos, p); perform pg_temp.assina(fernanda, p);
  perform pg_temp.como(sonia); perform public.dar_baixa(array[p]);

  -- 10) Farmácia: basta uma chefia; assinada, foi para a Direção
  p := pg_temp.pedir(beatriz, 'folga', 'Banco de horas', '2026-12-12', '2026-12-12', null);
  perform pg_temp.assina(roberto, p);

  -- 11) Pedido da Enfermeira: aguardando o Gerente
  p := pg_temp.pedir(carla, 'ponto', 'Esquecimento', '2026-12-04', '2026-12-04', null, null, '17:00');

  -- 12) Pedido do Gerente: aguardando a Coordenação
  p := pg_temp.pedir(roberto, 'folga', 'Banco de horas', '2026-12-22', '2026-12-22', null);

  -- 13) Seguiu só com uma assinatura (com justificativa) e está na Direção
  p := pg_temp.pedir(lucas, 'ferias', 'Férias', '2027-02-02', '2027-02-16', null);
  perform pg_temp.assina(fernanda, p, true, 'Enfermeiro em curso esta semana, combinado por telefone.', true);

  -- 14) Atualização de cadastro aprovada (ainda sem baixa)
  p := pg_temp.pedir(ana, 'requisicao', 'Atualização de endereço', current_date, current_date, 'Mudei para a Rua das Flores, 120.');
  perform pg_temp.assina(carla, p); perform pg_temp.assina(roberto, p);
end $$;

select set_config('request.jwt.claims', '', false), set_config('request.jwt.claim.sub', '', false);
select p.matricula, p.nome, count(s.id) pedidos
  from public.perfis p left join public.solicitacoes s on s.solicitante_id = p.id
 where p.id in (select id from auth.users where raw_app_meta_data->>'demo' = 'true') group by 1, 2 order by length(p.matricula), 1;
