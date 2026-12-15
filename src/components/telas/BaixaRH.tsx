'use client';

import { useMemo, useState } from 'react';
import { CheckCheck, ChevronDown, ClipboardCheck, Download, Undo2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useConsulta } from '@/lib/cacheTela';
import { buscarSolicitacoes } from '@/lib/consultas';
import { dataBR, dataHoraBR, mensagemErro, normalizar } from '@/lib/formato';
import { baixarCSV } from '@/lib/csv';
import { CATEGORIAS, dataCurta, detalhePedido, periodo, qtdDias, rotuloEtapa, rotuloTipo, semData, type Categoria, type Solicitacao } from '@/lib/solicitacoes';
import CartaoSolicitacao from '@/components/solicitacoes/CartaoSolicitacao';
import { Aviso, Botao, Cabecalho, Campo, CampoBusca, Segmentos, Vazio, inputCls } from '@/components/ui';
import { Paginacao, usePaginacao } from '@/components/Paginacao';
import Escolha from '@/components/Escolha';
import Selecao from '@/components/Selecao';

type Visao = 'pendentes' | 'baixados';

/** Colunas (telas largas): quem | pedido | período | horários/detalhe | aprovado ou baixa | protocolo */
const GRADE = 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_5.5rem]';
const ultimoAssinante = (s: Solicitacao) => [...(s.assinaturas ?? [])].sort((a, b) => a.criado_em.localeCompare(b.criado_em)).at(-1)?.nome ?? '';

/** Etapa final: o RH dá baixa no sistema dele dos pedidos já aprovados (em lote) */
export default function BaixaRH() {
  const supabase = useMemo(() => createClient(), []);
  const [visao, setVisao] = useState<Visao>('pendentes');
  const [busca, setBusca] = useState('');
  const [cat, setCat] = useState<Categoria | ''>('');
  const [unidade, setUnidade] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [ok, setOk] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  const { dados, erro: erroCarga, recarregar } = useConsulta('baixa-rh', () =>
    buscarSolicitacoes(supabase, (q) => q.eq('situacao', 'Aprovado'), true));

  const transfMarcadas = (dados ?? []).filter((x) => marcados.has(x.id) && x.categoria === 'transferencia').length;
  const unidades = useMemo(() => [...new Set((dados ?? []).map((s) => s.unidade_nome ?? 'Sem unidade'))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [dados]);
  const aprovadoEm = (s: Solicitacao) => [...(s.assinaturas ?? [])].sort((a, b) => a.criado_em.localeCompare(b.criado_em)).at(-1)?.criado_em ?? s.atualizado_em;

  const visiveis = useMemo(() => {
    const t = normalizar(busca);
    return (dados ?? []).filter((s) =>
      (visao === 'pendentes' ? !s.baixa_em : !!s.baixa_em)
      && (!cat || s.categoria === cat)
      && (!unidade || (s.unidade_nome ?? 'Sem unidade') === unidade)
      && (!de || s.data_fim >= de)
      && (!ate || s.data_inicio <= ate)
      && (!t || normalizar(`${s.solicitante_nome} ${s.solicitante_matricula} ${s.protocolo}`).includes(t)))
      .sort((a, b) => (visao === 'pendentes' ? aprovadoEm(a).localeCompare(aprovadoEm(b)) : (b.baixa_em ?? '').localeCompare(a.baixa_em ?? '')));
  }, [dados, visao, busca, cat, unidade, de, ate]);
  const pag = usePaginacao(visiveis, 50);
  const contagem = useMemo(() => ({
    pendentes: (dados ?? []).filter((s) => !s.baixa_em).length,
    baixados: (dados ?? []).filter((s) => s.baixa_em).length,
  }), [dados]);

  const todosMarcados = visiveis.length > 0 && visiveis.every((s) => marcados.has(s.id));
  function alternar(id: string) {
    setMarcados((m) => { const n = new Set(m); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  async function darBaixa() {
    const ids = [...marcados];
    setOcupado('lote');
    setErro(null);
    let feitos = 0;
    for (let i = 0; i < ids.length; i += 500) {
      const { data, error } = await supabase.rpc('dar_baixa', { p_ids: ids.slice(i, i + 500) });
      if (error) { setErro(mensagemErro(error)); break; }
      feitos += (data as number) ?? 0;
    }
    setOcupado(null);
    setMarcados(new Set());
    if (feitos) setOk(`Baixa registrada em ${feitos} ${feitos === 1 ? 'pedido' : 'pedidos'}.`);
    recarregar();
  }

  async function desfazer(s: Solicitacao) {
    if (!window.confirm(`Desfazer a baixa do protocolo ${s.protocolo}? Ele volta para "Pendentes de baixa".`)) return;
    setOcupado(s.id);
    const { error } = await supabase.rpc('desfazer_baixa', { p_id: s.id });
    setOcupado(null);
    if (error) return setErro(mensagemErro(error));
    setOk(`Baixa do protocolo ${s.protocolo} desfeita.`);
    recarregar();
  }

  function planilha() {
    baixarCSV(`siger-rh-${visao === 'pendentes' ? 'pendentes-de-baixa' : 'baixados'}.csv`,
      ['Protocolo', 'Nome', 'Matrícula', 'Cargo', 'Unidade', 'Pedido', 'Tipo', 'Início', 'Fim', 'Dias', 'Horários / detalhe', 'Justificativa', 'Aprovado em', 'Assinaturas', 'Baixa em', 'Baixa por'],
      visiveis.map((s) => [
        s.protocolo, s.solicitante_nome, s.solicitante_matricula, s.solicitante_cargo, s.unidade_nome, CATEGORIAS[s.categoria].titulo, rotuloTipo(s),
        semData(s.categoria) ? '' : dataBR(s.data_inicio), semData(s.categoria) ? '' : dataBR(s.data_fim),
        semData(s.categoria) ? '' : qtdDias(s.data_inicio, s.data_fim), detalhePedido(s), s.categoria === 'requisicao' ? '' : s.justificativa, dataCurta(aprovadoEm(s)),
        (s.assinaturas ?? []).map((a) => `${rotuloEtapa(a.etapa)}: ${a.nome}`).join(' | '),
        s.baixa_em ? dataHoraBR(s.baixa_em) : '', s.baixa_nome,
      ]));
  }

  return (
    <div className={`w-full ${marcados.size ? 'pb-40 lg:pb-24' : ''}`}>
      <Cabecalho icone={ClipboardCheck} titulo="Baixa do RH"
        descricao="Pedidos aprovados que precisam ser lançados no sistema do RH. Marque os que você já lançou e dê baixa de uma vez.">
        <Botao variante="secundario" onClick={planilha} disabled={!visiveis.length}>
          <Download className="size-4" aria-hidden /> Planilha
        </Botao>
      </Cabecalho>

      <div className="mt-4 sm:mt-6">
        <Segmentos rotulo="Situação da baixa" valor={visao} onChange={(v) => { setVisao(v); setMarcados(new Set()); }} contagem={contagem}
          opcoes={[['pendentes', 'Pendentes de baixa'], ['baixados', 'Com baixa']] as const} />
      </div>

      <div className="dock-card mt-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-6">
        <Campo rotulo="Buscar" className="sm:col-span-2"><CampoBusca valor={busca} onChange={setBusca} placeholder="Nome, matrícula ou protocolo" /></Campo>
        <Campo rotulo="Pedido">
          <Selecao valor={cat} onChange={(v) => setCat(v as Categoria | '')} vazio="Todos" rotulo="Pedido"
            opcoes={(Object.keys(CATEGORIAS) as Categoria[]).map((c) => ({ valor: c, rotulo: CATEGORIAS[c].titulo }))} />
        </Campo>
        <Campo rotulo="Unidade">
          <Escolha valor={unidade} onChange={setUnidade} vazio="Todas" rotulo="Unidade" placeholder="Digite a unidade"
            opcoes={unidades.map((u) => ({ valor: u, rotulo: u }))} />
        </Campo>
        <div className="grid grid-cols-2 gap-2 sm:col-span-2">
          <Campo rotulo="Período de"><input type="date" value={de} onChange={(e) => setDe(e.target.value)} className={inputCls} /></Campo>
          <Campo rotulo="até"><input type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} className={inputCls} /></Campo>
        </div>
      </div>

      {(erro || erroCarga) && <div className="mt-4"><Aviso>{erro ?? erroCarga}</Aviso></div>}
      {ok && <div className="mt-4"><Aviso tom="info">{ok}</Aviso></div>}

      {visao === 'pendentes' && visiveis.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <button type="button"
            onClick={() => setMarcados(todosMarcados ? new Set() : new Set(visiveis.map((s) => s.id)))}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-electric-cobalt/30 bg-white px-4 text-xs font-semibold text-electric-cobalt hover:bg-lavender-mist">
            <CheckCheck className="size-4" aria-hidden />
            {todosMarcados ? 'Desmarcar todos' : `Marcar os ${visiveis.length} filtrados`}
          </button>
        </div>
      )}

      <div className="mt-4">
        {!dados ? <p className="text-sm text-tinta-suave">Carregando…</p>
          : visiveis.length === 0 ? <Vazio>{visao === 'pendentes' ? 'Nenhum pedido aprovado esperando baixa.' : 'Nenhum pedido com baixa ainda.'}</Vazio>
          : (
            <div className="dock-card divide-y divide-linha overflow-hidden !p-0">
              <div className="hidden items-center gap-3 bg-faint-gray/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-gray lg:flex">
                {visao === 'pendentes' && <span className="w-5 shrink-0" aria-hidden />}
                <div className={`grid flex-1 gap-x-4 ${GRADE}`}>
                  <span>Funcionário</span><span>Pedido</span><span>Período</span><span>Horários / detalhe</span>
                  <span>{visao === 'pendentes' ? 'Aprovado' : 'Baixa'}</span><span className="text-right">Protocolo</span>
                </div>
                <span className="w-4 shrink-0" aria-hidden />
              </div>
              {pag.visiveis.map((s) => {
                const marcado = marcados.has(s.id);
                const estaAberta = aberta === s.id;
                const det = detalhePedido(s);
                return (
                  <div key={s.id} className={marcado ? 'bg-lavender-mist/60' : estaAberta ? 'bg-faint-gray/60' : ''}>
                    <div className="flex items-center gap-3 px-3 sm:px-4">
                      {visao === 'pendentes' && (
                        <label className="-m-2 flex shrink-0 cursor-pointer p-2" title="Marcar para dar baixa">
                          <input type="checkbox" checked={marcado} onChange={() => alternar(s.id)} aria-label={`Marcar ${s.protocolo}`}
                            className="size-5 accent-electric-cobalt" />
                        </label>
                      )}
                      <button type="button" onClick={() => setAberta(estaAberta ? null : s.id)} aria-expanded={estaAberta}
                        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
                        <span className={`min-w-0 flex-1 lg:grid lg:items-center lg:gap-x-4 ${GRADE}`}>
                          <span className="block min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink-charcoal">{s.solicitante_nome}</span>
                            <span className="block truncate text-xs text-tinta-suave">
                              {[`Mat. ${s.solicitante_matricula ?? '-'}`, s.solicitante_cargo, s.unidade_nome ?? 'Sede'].filter(Boolean).join(' | ')}
                            </span>
                          </span>
                          {/* celular e tela média: o resto em duas linhas */}
                          <span className="mt-0.5 block text-xs text-tinta-suave lg:hidden">
                            {CATEGORIAS[s.categoria].titulo}: <span className="font-medium text-ink-charcoal">{rotuloTipo(s)}</span>
                            {!semData(s.categoria) && <> | {periodo(s)}</>}
                            {det && <span className="block truncate font-medium text-ink-charcoal">{det}</span>}
                            <span className="block">
                              {visao === 'pendentes' ? `Aprovado em ${dataCurta(aprovadoEm(s))}` : `Baixa em ${dataCurta(s.baixa_em)} por ${s.baixa_nome ?? ''}`} | {s.protocolo}
                            </span>
                          </span>
                          <span className="hidden min-w-0 lg:block">
                            <span className="block truncate text-[11px] text-tinta-suave">{CATEGORIAS[s.categoria].titulo}</span>
                            <span className="block truncate text-sm">{rotuloTipo(s)}</span>
                          </span>
                          <span className="hidden text-sm lg:block">{semData(s.categoria) ? <span className="text-tinta-suave">-</span> : periodo(s)}</span>
                          <span className="hidden min-w-0 text-sm lg:block"><span className="line-clamp-2">{det || <span className="text-tinta-suave">-</span>}</span></span>
                          <span className="hidden text-sm lg:block">
                            {visao === 'pendentes' ? dataCurta(aprovadoEm(s)) : dataCurta(s.baixa_em)}
                            <span className="block truncate text-[11px] text-tinta-suave">{visao === 'pendentes' ? ultimoAssinante(s) : s.baixa_nome}</span>
                          </span>
                          <span className="hidden text-right font-mono text-xs text-tinta-suave lg:block">{s.protocolo}</span>
                        </span>
                        <ChevronDown className={`size-4 shrink-0 text-tinta-suave transition-transform ${estaAberta ? 'rotate-180' : ''}`} aria-hidden />
                      </button>
                    </div>
                    {estaAberta && (
                      <div className="border-t border-linha bg-papel/60 p-2 sm:p-3">
                        <CartaoSolicitacao s={s} mostrarSolicitante acoes={visao === 'baixados' ? (
                          <Botao variante="discreto" onClick={() => desfazer(s)} disabled={ocupado === s.id}>
                            <Undo2 className="size-4" aria-hidden /> Desfazer baixa
                          </Botao>
                        ) : undefined} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        {visiveis.length > 0 && <div className="mt-3"><Paginacao p={pag} rotulo="pedidos" /></div>}
      </div>

      {marcados.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 px-3 pb-2 lg:bottom-4 lg:left-72 lg:px-8">
          <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-electric-cobalt/30 bg-white p-3 shadow-xl sm:p-4">
            <p className="flex-1 text-sm font-bold text-ink-charcoal">
              {marcados.size} {marcados.size === 1 ? 'pedido marcado' : 'pedidos marcados'}
              {transfMarcadas > 0 && (
                <span className="block text-xs font-medium text-slate-gray">
                  {transfMarcadas === 1 ? '1 transferência: a lotação da pessoa muda' : `${transfMarcadas} transferências: a lotação das pessoas muda`} sozinha ao dar baixa.
                </span>
              )}
            </p>
            <button type="button" onClick={() => setMarcados(new Set())} aria-label="Desmarcar todos"
              className="inline-flex size-9 items-center justify-center rounded-full text-slate-gray hover:bg-faint-gray">
              <X className="size-4" aria-hidden />
            </button>
            <Botao carregando={ocupado === 'lote'} onClick={darBaixa}>
              <ClipboardCheck className="size-4" aria-hidden /> Dar baixa
            </Botao>
          </div>
        </div>
      )}
    </div>
  );
}
