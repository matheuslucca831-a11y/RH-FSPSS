'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useConsulta } from '@/lib/cacheTela';
import { buscarSolicitacoes } from '@/lib/consultas';
import { baixarCSV } from '@/lib/csv';
import { dataBR, normalizar } from '@/lib/formato';
import { CATEGORIAS, qtdDias, rotuloTipo, type Solicitacao } from '@/lib/solicitacoes';
import { Aviso } from '@/components/ui';
import Escolha from '@/components/Escolha';
import { FiltroPeriodo, FolhaRelatorio, Grupo, mesAtual, numRel, situacaoRel, tabRel, tdRel, textoPeriodo, thRel } from './Folha';

/** Folgas, férias e atestados: o que fica fora do trabalho */
const ehAusencia = (s: Solicitacao) => s.categoria === 'folga' || s.categoria === 'ferias' || (s.categoria === 'ponto' && s.tipo === 'Atestado');
const cargoDe = (s: Solicitacao) => s.solicitante_cargo?.trim() || 'Sem cargo';

/** Quem está fora no período: férias, folgas e atestados */
export default function RelAusencias() {
  const supabase = useMemo(() => createClient(), []);
  const [periodo, setPeriodo] = useState(mesAtual);
  const [fUnidade, setFUnidade] = useState('');
  const [fCargo, setFCargo] = useState('');
  const [soAprovados, setSoAprovados] = useState(false);

  // pedidos cujo período toca o período escolhido (negados e cancelados não contam)
  const { dados, erro } = useConsulta(`rel-ausencias:${periodo.de}:${periodo.ate}`, () =>
    buscarSolicitacoes(supabase, (q) => q.in('categoria', ['folga', 'ferias', 'ponto'])
      .in('situacao', ['Aprovado', 'Aguardando assinatura'])
      .lte('data_inicio', periodo.ate).gte('data_fim', periodo.de)), [periodo.de, periodo.ate]);

  const base = useMemo(() => (dados ?? []).filter(ehAusencia).sort((a, b) => a.data_inicio.localeCompare(b.data_inicio)), [dados]);
  const unidades = useMemo(() => [...new Set(base.map((s) => s.unidade_nome ?? 'Sede'))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [base]);
  const cargos = useMemo(() => [...new Set(base.map(cargoDe))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [base]);

  const lista = useMemo(() => base.filter((s) =>
    (!fUnidade || (s.unidade_nome ?? 'Sede') === fUnidade)
    && (!fCargo || normalizar(cargoDe(s)) === normalizar(fCargo))
    && (!soAprovados || s.situacao === 'Aprovado')), [base, fUnidade, fCargo, soAprovados]);

  const grupos = useMemo(() => {
    const g = new Map<string, Solicitacao[]>();
    for (const s of lista) {
      const u = s.unidade_nome ?? 'Sede';
      if (!g.has(u)) g.set(u, []);
      g.get(u)!.push(s);
    }
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [lista]);

  const filtros = [textoPeriodo(periodo), fUnidade || 'todas as unidades', fCargo ? `cargo ${fCargo}` : 'todos os cargos',
    soAprovados ? 'só aprovados' : 'inclui pedidos aguardando assinatura'].join(', ');

  function exportar() {
    baixarCSV(`ausencias-${periodo.de}-a-${periodo.ate}.csv`,
      ['Unidade', 'Funcionário', 'Matrícula', 'Cargo', 'Pedido', 'Tipo', 'Início', 'Fim', 'Dias', 'Situação', 'Protocolo'],
      lista.map((s) => [s.unidade_nome ?? 'Sede', s.solicitante_nome, s.solicitante_matricula, s.solicitante_cargo,
        CATEGORIAS[s.categoria].titulo, rotuloTipo(s), dataBR(s.data_inicio), dataBR(s.data_fim), qtdDias(s.data_inicio, s.data_fim), situacaoRel(s), s.protocolo]));
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <FiltroPeriodo valor={periodo} onChange={setPeriodo} />
        <Escolha valor={fUnidade} onChange={setFUnidade} vazio="Todas as unidades" rotulo="Unidade" compacto placeholder="Digite a unidade"
          className="w-full sm:w-64" opcoes={unidades.map((u) => ({ valor: u, rotulo: u }))} />
        <Escolha valor={fCargo} onChange={setFCargo} vazio="Todos os cargos" rotulo="Cargo" compacto placeholder="Digite o cargo"
          className="w-full sm:w-56" opcoes={cargos.map((c) => ({ valor: c, rotulo: c }))} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={soAprovados} onChange={(e) => setSoAprovados(e.target.checked)} className="size-4 accent-electric-cobalt" />
          Só aprovados
        </label>
      </div>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}

      <FolhaRelatorio titulo="Ausências no período" filtros={`${filtros}. Total: ${lista.length}.`} carregando={!dados} onCSV={exportar}>
        {grupos.length === 0 && <p className="text-sm">Nenhuma ausência no período.</p>}
        {grupos.map(([unidade, ls]) => (
          <Grupo key={unidade} titulo={unidade} total={ls.length}>
            <table className={tabRel}>
              <thead>
                <tr>
                  <th className={thRel}>Funcionário</th><th className={thRel}>Cargo</th><th className={thRel}>Tipo</th>
                  <th className={thRel}>Início</th><th className={thRel}>Fim</th><th className={`${thRel} text-right`}>Dias</th><th className={thRel}>Situação</th>
                </tr>
              </thead>
              <tbody>
                {ls.map((s) => (
                  <tr key={s.id}>
                    <td className={tdRel}>{s.solicitante_nome}<span className="block text-[10px] text-black/60">Mat. {s.solicitante_matricula ?? '-'}</span></td>
                    <td className={tdRel}>{s.solicitante_cargo}</td>
                    <td className={tdRel}>{rotuloTipo(s)}<span className="block text-[10px] text-black/60">{CATEGORIAS[s.categoria].titulo}</span></td>
                    <td className={`${tdRel} whitespace-nowrap`}>{dataBR(s.data_inicio)}</td>
                    <td className={`${tdRel} whitespace-nowrap`}>{dataBR(s.data_fim)}</td>
                    <td className={numRel}>{qtdDias(s.data_inicio, s.data_fim)}</td>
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
