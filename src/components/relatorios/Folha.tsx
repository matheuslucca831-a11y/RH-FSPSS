'use client';

import type { ReactNode } from 'react';
import { Download, Printer } from 'lucide-react';
import { competenciaAtual, dataBR, dataHoraBR, deslocarCompetencia, fimDoMes } from '@/lib/formato';
import { dataCurta, type Solicitacao } from '@/lib/solicitacoes';
import { Botao, campoCls } from '@/components/ui';

/** Folha do relatório: cabeçalho da Fundação, filtros usados e conteúdo. Sai limpa na impressão. */
export function FolhaRelatorio({ titulo, filtros, carregando, onCSV, children }: {
  titulo: string; filtros: string; carregando: boolean; onCSV?: () => void; children: ReactNode;
}) {
  return (
    <article className="sempre-claro mt-4 rounded-2xl border border-linha bg-white p-4 text-black shadow-xs sm:p-6 print:mt-0 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-black pb-3">
        <div className="min-w-0">
          <p className="text-[13px] font-bold uppercase tracking-wide">Fundação de Saúde Pública de São Sebastião</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider">SIGER RH | Recursos Humanos</p>
          <h2 className="mt-2 text-lg font-bold">{titulo}</h2>
          <p className="text-[12px] text-black/70">{filtros}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-2 print:hidden">
            {onCSV && (
              <Botao variante="secundario" onClick={onCSV} disabled={carregando}>
                <Download className="size-4" aria-hidden /> Planilha
              </Botao>
            )}
            <Botao variante="secundario" onClick={() => window.print()} disabled={carregando}>
              <Printer className="size-4" aria-hidden /> Imprimir / PDF
            </Botao>
          </div>
          <span className="text-[10px] text-black/60">Emitido em {dataHoraBR(new Date().toISOString())}</span>
        </div>
      </div>
      {carregando ? <p className="mt-6 text-sm text-tinta-suave" role="status">Carregando…</p> : <div className="mt-4">{children}</div>}
    </article>
  );
}

/** Bloco com título e tabela; não quebra no meio na impressão quando cabe na página */
export function Grupo({ titulo, total, children }: { titulo: string; total?: number; children: ReactNode }) {
  return (
    <section className="mb-6 break-inside-avoid-page">
      <h3 className="mb-1.5 flex items-baseline justify-between gap-3 border-b border-black/40 pb-1 text-[12px] font-bold uppercase tracking-wide">
        {titulo}
        {total !== undefined && <span className="shrink-0 text-[11px] font-semibold normal-case">{total} {total === 1 ? 'registro' : 'registros'}</span>}
      </h3>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

export const tabRel = 'w-full border-collapse text-[11.5px]';
export const thRel = 'border border-black/30 bg-black/5 px-2 py-1 text-left font-semibold whitespace-nowrap';
export const tdRel = 'border border-black/30 px-2 py-1 align-top';
export const numRel = `${tdRel} text-right tabular-nums`;

export type Periodo = { de: string; ate: string };
export const mesAtual = (): Periodo => ({ de: competenciaAtual(), ate: fimDoMes(competenciaAtual()) });
export const textoPeriodo = (p: Periodo) => `Período: ${dataBR(p.de)} a ${dataBR(p.ate)}`;
/** Limites do período em horário de Brasília (para datas de envio) */
export const limites = (p: Periodo) => ({ de: `${p.de}T00:00:00-03:00`, ate: `${p.ate}T23:59:59-03:00` });

/** De/até com atalhos de mês */
export function FiltroPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  const anterior = deslocarCompetencia(competenciaAtual(), -1);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>De</span>
      <input type="date" value={valor.de} onChange={(e) => e.target.value && onChange({ ...valor, de: e.target.value })} aria-label="De" className={`${campoCls} w-auto`} />
      <span>até</span>
      <input type="date" value={valor.ate} min={valor.de} onChange={(e) => e.target.value && onChange({ ...valor, ate: e.target.value })} aria-label="Até" className={`${campoCls} w-auto`} />
      <Botao variante="discreto" onClick={() => onChange(mesAtual())}>Este mês</Botao>
      <Botao variante="discreto" onClick={() => onChange({ de: anterior, ate: fimDoMes(anterior) })}>Mês anterior</Botao>
    </div>
  );
}

/** Situação em texto corrido, como vai na folha */
export function situacaoRel(s: Solicitacao) {
  if (s.situacao === 'Aprovado') return s.baixa_em ? 'Aprovado, com baixa no RH' : 'Aprovado, aguardando baixa';
  if (s.situacao.startsWith('Aguardando')) return s.etapa_nome ? `Aguardando: ${s.etapa_nome}` : 'Aguardando assinatura';
  return s.situacao;
}

/** Quem assinou, em uma linha */
export const assinaturasRel = (s: Solicitacao) =>
  (s.assinaturas ?? []).map((a) => `${a.nome}${a.decisao === 'Negado' ? ' (negou)' : ''}, ${dataCurta(a.criado_em)}`).join('; ');
