'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { normalizar } from '@/lib/formato';
import { CATEGORIAS, periodo, rotuloTipo, type Categoria, type Solicitacao } from '@/lib/solicitacoes';
import { CampoBusca, campoCls, Selo, Vazio } from '@/components/ui';
import { Paginacao, usePaginacao } from '@/components/Paginacao';
import CartaoSolicitacao from './CartaoSolicitacao';
import Escolha from '@/components/Escolha';
import Selecao from '@/components/Selecao';

type Props = {
  itens: Solicitacao[] | undefined;
  mostrarSolicitante?: boolean;
  acoes?: (s: Solicitacao) => ReactNode;
  destaque?: (s: Solicitacao) => boolean;
  vazio: ReactNode;
  /** Filtro por unidade (Direção) */
  comUnidade?: boolean;
  /** Cartão enxuto (tela Para assinar): só o essencial, detalhes recolhidos */
  compacto?: boolean;
  porPagina?: number;
  /** Uma linha por pedido (como em Todas as solicitações): clicar abre os dados e as ações */
  linhas?: boolean;
  /** Assinar vários: quais podem ser marcados e quais estão marcados */
  selecao?: { pode: (s: Solicitacao) => boolean; marcados: Set<string>; alternar: (id: string) => void };
};

/** Colunas das linhas (telas largas): quem | pedido | período | situação | protocolo */
const GRADE = 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1fr)_8.5rem_5.5rem]';
const GRADE_SEM_SITUACAO = 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1fr)_5.5rem]';

/** Busca + filtro de tipo + cartões (ou linhas) paginados */
export default function ListaSolicitacoes({ itens, mostrarSolicitante, acoes, destaque, vazio, comUnidade, porPagina = 25, selecao, compacto, linhas }: Props) {
  const q = useSearchParams().get('q');
  const [busca, setBusca] = useState(q ?? '');
  const [cat, setCat] = useState<Categoria | ''>('');
  const [unidade, setUnidade] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const grade = compacto ? GRADE_SEM_SITUACAO : GRADE;

  const unidades = useMemo(
    () => [...new Set((itens ?? []).map((s) => s.unidade_nome).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [itens],
  );

  const visiveis = useMemo(() => {
    const t = normalizar(busca);
    return (itens ?? []).filter((s) =>
      (!cat || s.categoria === cat)
      && (!unidade || s.unidade_nome === unidade)
      && (!t || normalizar(`${s.solicitante_nome} ${s.solicitante_matricula} ${s.protocolo} ${s.tipo} ${s.subtipo ?? ''}`).includes(t)));
  }, [itens, busca, cat, unidade]);
  const pag = usePaginacao(visiveis, porPagina);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <CampoBusca valor={busca} onChange={setBusca} className="w-full min-w-56 flex-1 sm:w-auto"
          placeholder={mostrarSolicitante ? 'Buscar nome, matrícula ou protocolo' : 'Buscar protocolo ou tipo'} />
        <Selecao valor={cat} onChange={(v) => setCat(v as Categoria | '')} vazio="Todos os tipos" rotulo="Tipo de pedido" compacto
          className="min-w-44 flex-1 sm:w-56 sm:flex-none" opcoes={(Object.keys(CATEGORIAS) as Categoria[]).map((c) => ({ valor: c, rotulo: CATEGORIAS[c].titulo }))} />
        {comUnidade && unidades.length > 1 && (
          <Escolha valor={unidade} onChange={setUnidade} vazio="Todas as unidades" rotulo="Unidade" compacto placeholder="Digite a unidade"
            className="min-w-44 flex-1 sm:w-64 sm:flex-none" opcoes={unidades.map((u) => ({ valor: u, rotulo: u }))} />
        )}
      </div>

      {linhas ? (
        <div className="mt-4">
          {!itens && <p className="text-sm text-tinta-suave" role="status">Carregando…</p>}
          {itens && visiveis.length === 0 && <Vazio>{itens.length === 0 ? vazio : 'Nada encontrado com esses filtros.'}</Vazio>}
          {pag.visiveis.length > 0 && (
            <div className="dock-card divide-y divide-linha overflow-hidden !p-0">
              <div className="hidden items-center gap-3 bg-faint-gray/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-gray md:flex">
                {selecao && <span className="w-5 shrink-0" aria-hidden />}
                <div className={`grid flex-1 gap-x-4 ${grade}`}>
                  <span>{mostrarSolicitante ? 'Funcionário' : 'Pedido'}</span><span>{mostrarSolicitante ? 'Pedido' : 'Tipo'}</span>
                  <span>Período</span>{!compacto && <span>Situação</span>}<span className="text-right">Protocolo</span>
                </div>
                <span className="w-4 shrink-0" aria-hidden />
              </div>
              {pag.visiveis.map((s) => {
                const pode = !!selecao?.pode(s);
                const marcado = pode && selecao!.marcados.has(s.id);
                const estaAberta = aberta === s.id;
                return (
                  <div key={s.id} className={marcado ? 'bg-lavender-mist/60' : estaAberta ? 'bg-faint-gray/60' : ''}>
                    <div className="flex items-center gap-3 px-3 sm:px-4">
                      {selecao && (pode ? (
                        <label className="-m-2 flex shrink-0 cursor-pointer p-2" title="Marcar para assinar junto com outros">
                          <input type="checkbox" checked={marcado} onChange={() => selecao.alternar(s.id)} aria-label={`Marcar o pedido ${s.protocolo}`}
                            className="size-5 accent-electric-cobalt" />
                        </label>
                      ) : <span className="w-5 shrink-0" aria-hidden />)}
                      <button type="button" onClick={() => setAberta(estaAberta ? null : s.id)} aria-expanded={estaAberta}
                        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
                        <span className={`min-w-0 flex-1 md:grid md:items-center md:gap-x-4 ${grade}`}>
                          <span className="block min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink-charcoal">
                              {mostrarSolicitante ? s.solicitante_nome : CATEGORIAS[s.categoria].titulo}
                            </span>
                            {mostrarSolicitante && (
                              <span className="block truncate text-xs text-tinta-suave">
                                {[s.solicitante_matricula && `Mat. ${s.solicitante_matricula}`, s.solicitante_cargo, s.unidade_nome].filter(Boolean).join(' | ')}
                              </span>
                            )}
                          </span>
                          {/* celular: pedido e data numa linha só */}
                          <span className="mt-0.5 block truncate text-xs text-tinta-suave md:hidden">
                            {mostrarSolicitante && `${CATEGORIAS[s.categoria].titulo}: `}<span className="font-medium text-ink-charcoal">{rotuloTipo(s)}</span> | {periodo(s)}
                          </span>
                          <span className="hidden min-w-0 md:block">
                            {mostrarSolicitante && <span className="block truncate text-[11px] text-tinta-suave">{CATEGORIAS[s.categoria].titulo}</span>}
                            <span className="block truncate text-sm">{rotuloTipo(s)}</span>
                          </span>
                          <span className="hidden text-sm md:block">{periodo(s)}</span>
                          {!compacto && <span className="hidden md:block"><Selo texto={s.situacao} /></span>}
                          <span className="hidden text-right font-mono text-xs text-tinta-suave md:block">{s.protocolo}</span>
                        </span>
                        {!compacto && <span className="shrink-0 md:hidden"><Selo texto={s.situacao} /></span>}
                        <ChevronDown className={`size-4 shrink-0 text-tinta-suave transition-transform ${estaAberta ? 'rotate-180' : ''}`} aria-hidden />
                      </button>
                    </div>
                    {estaAberta && (
                      <div className="border-t border-linha bg-papel/60 p-2 sm:p-3">
                        <CartaoSolicitacao s={s} mostrarSolicitante={mostrarSolicitante} acoes={acoes?.(s)} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-3"><Paginacao p={pag} rotulo="solicitações" /></div>
        </div>
      ) : (
      <div className="mt-4 space-y-3">
        {!itens && <p className="text-sm text-tinta-suave" role="status">Carregando…</p>}
        {itens && visiveis.length === 0 && <Vazio>{itens.length === 0 ? vazio : 'Nada encontrado com esses filtros.'}</Vazio>}
        {pag.visiveis.map((s) => (
          <CartaoSolicitacao key={s.id} s={s} mostrarSolicitante={mostrarSolicitante} acoes={acoes?.(s)} destaque={destaque?.(s)} compacto={compacto}
            selecao={selecao?.pode(s) ? { marcado: selecao.marcados.has(s.id), alternar: () => selecao.alternar(s.id) } : undefined} />
        ))}
        <Paginacao p={pag} rotulo="solicitações" />
      </div>
      )}
    </>
  );
}
