-- =====================================================================
-- SIGER RH | FSPSS
-- 013_unidades_fspss.sql: cadastra as unidades da FSPSS (lista de contatos
-- das unidades), para aparecerem em Transferência de lotação, no cadastro de
-- usuários e nos filtros. Não duplica: pula o nome que já existe (sem
-- diferenciar maiúsculas e acentos). Pode rodar de novo sem problema.
-- =====================================================================

insert into public.unidades (nome, ativa)
select n, true
from unnest(array[
  'Centro Municipal de Infectologia (CEMIN)',
  'Consultório de Prótese (LRPD)',
  'Centro de Especialidades Odontológicas (CEO)',
  'Centro de Incentivo ao Aleitamento Materno (CIAMA)',
  'Centro de Incentivo ao Aleitamento Materno (CIAMA) Boiçucanga',
  'Centro Gestacional Harmonia para a Vida (CIAMA)',
  'Centro de Saúde de Boiçucanga Dr. Arno Sens',
  'Centro de Reabilitação Boiçucanga',
  'Centro de Reabilitação Topolândia',
  'Centro de Saúde de Topolândia Josiane Pereira de Jesus',
  'Centro de Saúde Enseada',
  'Centro de Saúde II Dr. Carlos Alberto Câmara Leal Oliveira',
  'CAPS AD',
  'CAPS I',
  'CAPS Infantil',
  'Hospital da Costa Sul (Boiçucanga)',
  'UBS Boiçucanga',
  'UBS Morro do Abrigo',
  'UBS Topolândia',
  'UBS Enseada',
  'USF Barequeçaba',
  'USF Barra do Sahy',
  'USF Barra do Una',
  'USF Boiçucanga I',
  'USF Boiçucanga II',
  'USF Boracéia',
  'USF Cambury I',
  'USF Cambury II',
  'USF Canto do Mar',
  'USF Centro',
  'USF Enseada I',
  'USF Enseada II',
  'USF Itatinga I',
  'USF Itatinga II',
  'USF Jaraguá',
  'USF Juquehy I',
  'USF Juquehy II',
  'USF Maresias I',
  'USF Maresias II',
  'USF Maresias III',
  'USF Morro do Abrigo',
  'USF Olaria',
  'USF Paúba',
  'USF Pontal da Cruz',
  'USF São Francisco',
  'USF Varadouro',
  'Sede',
  'Almoxarifado',
  'Centro de Especialidades Costa Norte'
]) as n
where not exists (
  select 1 from public.unidades u
   where translate(lower(trim(u.nome)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
       = translate(lower(n), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'));
