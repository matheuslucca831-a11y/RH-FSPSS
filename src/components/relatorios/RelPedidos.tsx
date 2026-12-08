'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useConsulta } from '@/lib/cacheTela';
import { buscarSolicitacoes } from '@/lib/consultas';
import { baixarCSV } from '@/lib/csv';
import { dataBR } from '@/lib/formato';
import { CATEGORIAS, dataCurta, horarios, periodo as periodoDe, rotuloTipo, type Categoria, type Solicitacao } from '@/lib/solicitacoes';
import { Aviso } from '@/components/ui';
import Escolha from '@/components/Escolha';
import Selecao from '@/components/Selecao';
import { assinaturasRel, FiltroPeriodo, FolhaRelatorio, Grupo, limites, mesAtual, situacaoRel, tabRel, tdRel, textoPeriodo, thRel } from './Folha';

const SITUACOES_REL: [string, string, (s: Solicitacao) => boolean][] = [
  ['aguardando', 'Aguardando assinatura', (s) => s.situacao.startsWith('Aguardando')],
  ['sem-baixa', 'Aprovados, sem baixa', (s) => s.situacao === 'Aprovado' && !s.baixa_em],
  ['baixa', 'Com baixa no RH', (s) => s.situacao === 'Aprovado' && !!s.baixa_em],
  ['negado', 'Negados', (s) => s.situacao === 'Negado'],
  ['cancelado', 'Cancelados', (s) => s.situacao === 'Cancelado'],
];

/** Data, período ou detalhe do pedido */
function detalhe(s: Solicitacao) {
  if (s.categoria === 'transferencia') return s.unidade_destino_nome ? `Para: ${s.unidade_destino_nome}` : '';
  if (s.categoria === 'requisicao') return s.justificativa ?? '';
  if (s.categoria === 'cancelamento') return s.referencia_protocolo ? `Cancela ${s.referencia_protocolo}` : '';
  const hs = horarios(s);
  return `${periodoDe(s)}${hs.length ? ` (${hs.map((h) => `${h.rotulo} ${h.hora}`).join(', ')})` : ''}`;
}

/** Todos os pedidos enviados no período, por tipo de pedido */
export default function RelPedidos() {
  const supabase = useMemo(() => createClient(), []);
  const [periodo, setPeriodo] = useState(mesAtual);
  const [fCat, setFCat] = useState<Categoria | ''>('');
  const [fUnidade, setFUnidade] = useState('');
  const [fSituacao, setFSituacao] = useState('');
  const l = limites(periodo);
  const { dados, erro } = useConsulta(`rel-pedidos:${periodo.de}:${periodo.ate}`, () =>
    buscarSolicitacoes(supabase, (q) => q.gte('criado_em', l.de).lte('criado_em', l.ate), true), [periodo.de, periodo.ate]);

  const unidades = useMemo(() => [...new Set((dados ?? []).map((s) => s.unidade_nome ?? 'Sede'))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [dados]);
  const lista = useMemo(() => {
    const f = SITUACOES_REL.find(([v]) => v === fSituacao)?.[2];
    return (dados ?? []).filter((s) => (!fCat || s.categoria === fCat) && (!fUnidade || (s.unidade_nome ?? 'Sede') === fUnidade) && (!f || f(s)));
  }, [dados, fCat, fUnidade, fSituacao]);
  const grupos = useMemo(() => (Object.keys(CATEGORIAS) as Categoria[])
    .map((c) => [c, lista.filter((s) => s.categoria === c)] as const).filter(([, ls]) => ls.length > 0), [lista]);

  const filtros = [
    `${textoPeriodo(periodo)} (data de envio)`,
    fCat ? CATEGORIAS[fCat].titulo : 'todos os pedidos',
    fUnidade || 'todas as unidades',
    SITUACOES_REL.find(([v]) => v === fSituacao)?.[1].toLowerCase() ?? 'qualquer situação',
  ].join(', ');

  function exportar() {
    baixarCSV(`pedidos-${periodo.de}-a-${periodo.ate}.csv`,
      ['Protocolo', 'Enviado em', 'Funcionário', 'Matrícula', 'Cargo', 'Unidade', 'Pedido', 'Tipo', 'Detalhe', 'Assinaturas', 'Situação'],
      lista.map((s) => [s.protocolo, dataCurta(s.criado_em), s.solicitante_nome, s.solicitante_matricula, s.solicitante_cargo, s.unidade_nome ?? 'Sede',
        CATEGORIAS[s.categoria].titulo, rotuloTipo(s), detalhe(s), assinaturasRel(s), situacaoRel(s)]));
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <FiltroPeriodo valor={periodo} onChange={setPeriodo} />
        <Selecao valor={fCat} onChange={(v) => setFCat(v as Categoria | '')} vazio="Todos os pedidos" rotulo="Pedido" compacto className="w-full sm:w-56"
          opcoes={(Object.keys(CATEGORIAS) as Categoria[]).map((c) => ({ valor: c, rotulo: CATEGORIAS[c].titulo }))} />
        <Escolha valor={fUnidade} onChange={setFUnidade} vazio="Todas as unidades" rotulo="Unidade" compacto placeholder="Digite a unidade"
          className="w-full sm:w-64" opcoes={unidades.map((u) => ({ valor: u, rotulo: u }))} />
        <Selecao valor={fSituacao} onChange={setFSituacao} vazio="Qualquer situação" rotulo="Situação" compacto className="w-full sm:w-56"
          opcoes={SITUACOES_REL.map(([v, r]) => ({ valor: v, rotulo: r }))} />
      </div>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}

      <FolhaRelatorio titulo="Pedidos por período" filtros={`${filtros}. Total: ${lista.length}.`} carregando={!dados} onCSV={exportar}>
        {grupos.length === 0 && <p className="text-sm">Nenhum pedido no período.</p>}
        {grupos.map(([c, ls]) => (
          <Grupo key={c} titulo={CATEGORIAS[c].titulo} total={ls.length}>
            <table className={tabRel}>
              <thead>
                <tr>
                  <th className={thRel}>Protocolo</th><th className={thRel}>Enviado</th><th className={thRel}>Funcionário</th>
                  <th className={thRel}>Unidade</th><th className={thRel}>Tipo</th><th className={thRel}>Período / Detalhe</th>
                  <th className={thRel}>Assinaturas</th><th className={thRel}>Situação</th>
                </tr>
              </thead>
              <tbody>
                {ls.map((s) => (
                  <tr key={s.id}>
                    <td className={`${tdRel} whitespace-nowrap font-mono`}>{s.protocolo}</td>
                    <td className={`${tdRel} whitespace-nowrap`}>{dataBR(s.criado_em.slice(0, 10))}</td>
                    <td className={tdRel}>{s.solicitante_nome}<span className="block text-[10px] text-black/60">Mat. {s.solicitante_matricula ?? '-'}{s.solicitante_cargo ? ` | ${s.solicitante_cargo}` : ''}</span></td>
                    <td className={tdRel}>{s.unidade_nome ?? 'Sede'}</td>
                    <td className={tdRel}>{rotuloTipo(s)}</td>
                    <td className={`${tdRel} max-w-64`}><span className="line-clamp-3">{detalhe(s)}</span></td>
                    <td className={`${tdRel} text-[10.5px]`}>{assinaturasRel(s)}</td>
                    <td className={tdRel}>{situacaoRel(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Grupo>
        ))}
      </FolhaRelatorio>
    </>
  );
}
