'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useConsulta } from '@/lib/cacheTela';
import { buscarSolicitacoes } from '@/lib/consultas';
import { baixarCSV } from '@/lib/csv';
import { CATEGORIAS, rotuloTipo, type Categoria, type Solicitacao } from '@/lib/solicitacoes';
import { Aviso } from '@/components/ui';
import { FiltroPeriodo, FolhaRelatorio, Grupo, limites, mesAtual, numRel, tabRel, tdRel, textoPeriodo, thRel } from './Folha';

const COLUNAS: [string, (s: Solicitacao) => boolean][] = [
  ['Aguardando assinatura', (s) => s.situacao.startsWith('Aguardando')],
  ['Aprovados, sem baixa', (s) => s.situacao === 'Aprovado' && !s.baixa_em],
  ['Com baixa no RH', (s) => s.situacao === 'Aprovado' && !!s.baixa_em],
  ['Negados', (s) => s.situacao === 'Negado'],
  ['Cancelados', (s) => s.situacao === 'Cancelado'],
];

function agrupar(ls: Solicitacao[], chave: (s: Solicitacao) => string) {
  const m = new Map<string, Solicitacao[]>();
  for (const s of ls) {
    const k = chave(s);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(s);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
}

/** Números do período: pedidos enviados por tipo, situação e unidade */
export default function RelResumo() {
  const supabase = useMemo(() => createClient(), []);
  const [periodo, setPeriodo] = useState(mesAtual);
  const l = limites(periodo);
  const { dados, erro } = useConsulta(`rel-resumo:${periodo.de}:${periodo.ate}`, () =>
    buscarSolicitacoes(supabase, (q) => q.gte('criado_em', l.de).lte('criado_em', l.ate), true), [periodo.de, periodo.ate]);
  const linhas = useMemo(() => dados ?? [], [dados]);

  const porUnidade = useMemo(() => agrupar(linhas, (s) => s.unidade_nome ?? 'Sede'), [linhas]);
  const porTipo = useMemo(() => agrupar(linhas, (s) => `${CATEGORIAS[s.categoria].titulo}: ${rotuloTipo(s)}`), [linhas]);
  const pessoas = useMemo(() => agrupar(linhas.filter((s) => s.situacao !== 'Cancelado'), (s) => `${s.solicitante_nome}|${s.solicitante_matricula ?? ''}|${s.unidade_nome ?? 'Sede'}`)
    .sort((a, b) => b[1].length - a[1].length).slice(0, 10), [linhas]);

  const cabecalho = (primeira: string) => (
    <tr>
      <th className={thRel}>{primeira}</th><th className={`${thRel} text-right`}>Total</th>
      {COLUNAS.map(([r]) => <th key={r} className={`${thRel} text-right`}>{r}</th>)}
    </tr>
  );
  const linhaNumeros = (rotulo: string, ls: Solicitacao[], forte = false) => (
    <tr key={rotulo} className={forte ? 'font-bold' : ''}>
      <td className={tdRel}>{rotulo}</td>
      <td className={numRel}>{ls.length}</td>
      {COLUNAS.map(([r, f]) => <td key={r} className={numRel}>{ls.filter(f).length || ''}</td>)}
    </tr>
  );

  function exportar() {
    baixarCSV(`resumo-rh-${periodo.de}-a-${periodo.ate}.csv`, ['Unidade', 'Total', ...COLUNAS.map(([r]) => r)],
      porUnidade.map(([u, ls]) => [u, ls.length, ...COLUNAS.map(([, f]) => ls.filter(f).length)]));
  }

  return (
    <>
      <div className="print:hidden"><FiltroPeriodo valor={periodo} onChange={setPeriodo} /></div>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}

      <FolhaRelatorio titulo="Resumo do período" filtros={`${textoPeriodo(periodo)} (pedidos pela data de envio).`} carregando={!dados} onCSV={exportar}>
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Pedidos enviados', linhas.length],
            ['Aguardando assinatura', linhas.filter(COLUNAS[0][1]).length],
            ['Aprovados, sem baixa', linhas.filter(COLUNAS[1][1]).length],
            ['Negados', linhas.filter(COLUNAS[3][1]).length],
          ].map(([r, v]) => (
            <div key={r as string} className="rounded border border-black/30 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wide text-black/60">{r}</p>
              <p className="text-xl font-bold tabular-nums">{v}</p>
            </div>
          ))}
        </div>

        <Grupo titulo="Por tipo de pedido e situação">
          <table className={tabRel}>
            <thead>{cabecalho('Pedido')}</thead>
            <tbody>
              {(Object.keys(CATEGORIAS) as Categoria[]).filter((c) => linhas.some((s) => s.categoria === c))
                .map((c) => linhaNumeros(CATEGORIAS[c].titulo, linhas.filter((s) => s.categoria === c)))}
              {linhaNumeros('Total', linhas, true)}
            </tbody>
          </table>
        </Grupo>

        <Grupo titulo="Por unidade">
          {porUnidade.length === 0 ? <p className="text-sm">Nenhum pedido no período.</p> : (
            <table className={tabRel}>
              <thead>{cabecalho('Unidade')}</thead>
              <tbody>
                {porUnidade.map(([u, ls]) => linhaNumeros(u, ls))}
                {linhaNumeros('Total', linhas, true)}
              </tbody>
            </table>
          )}
        </Grupo>

        {porTipo.length > 0 && (
          <Grupo titulo="Por motivo">
            <table className={tabRel}>
              <thead>{cabecalho('Motivo')}</thead>
              <tbody>{porTipo.map(([t, ls]) => linhaNumeros(t, ls))}</tbody>
            </table>
          </Grupo>
        )}

        {pessoas.length > 0 && (
          <Grupo titulo="Quem mais pediu no período">
            <table className={tabRel}>
              <thead>
                <tr><th className={thRel}>Funcionário</th><th className={thRel}>Matrícula</th><th className={thRel}>Unidade</th><th className={`${thRel} text-right`}>Pedidos</th></tr>
              </thead>
              <tbody>
                {pessoas.map(([k, ls]) => {
                  const [nome, mat, uni] = k.split('|');
                  return (
                    <tr key={k}><td className={tdRel}>{nome}</td><td className={tdRel}>{mat}</td><td className={tdRel}>{uni}</td><td className={numRel}>{ls.length}</td></tr>
                  );
                })}
              </tbody>
            </table>
          </Grupo>
        )}
      </FolhaRelatorio>
    </>
  );
}
