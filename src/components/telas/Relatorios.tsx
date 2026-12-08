'use client';

import { useState } from 'react';
import { BarChart3, CalendarX, Inbox, Users } from 'lucide-react';
import { Cabecalho } from '@/components/ui';
import RelResumo from '@/components/relatorios/RelResumo';
import RelAusencias from '@/components/relatorios/RelAusencias';
import RelPedidos from '@/components/relatorios/RelPedidos';
import RelFuncionarios from '@/components/relatorios/RelFuncionarios';

const RELATORIOS = [
  { id: 'resumo', titulo: 'Resumo do período', descricao: 'Números por tipo de pedido, situação e unidade', icone: BarChart3 },
  { id: 'ausencias', titulo: 'Ausências no período', descricao: 'Quem está de férias, folga ou atestado', icone: CalendarX },
  { id: 'pedidos', titulo: 'Pedidos por período', descricao: 'Lista completa com assinaturas e situação', icone: Inbox },
  { id: 'funcionarios', titulo: 'Funcionários por unidade', descricao: 'Cargo, acesso e fluxo de assinatura', icone: Users },
] as const;
type Id = (typeof RELATORIOS)[number]['id'];

/** Relatórios prontos para imprimir ou salvar em PDF (mesmo estilo do sistema da DAE) */
export default function Relatorios() {
  const [rel, setRel] = useState<Id>('resumo');

  return (
    <div className="w-full">
      <div className="print:hidden">
        <Cabecalho icone={BarChart3} titulo="Relatórios" descricao="Escolha o relatório, ajuste os filtros e imprima, salve em PDF ou baixe a planilha." />
        <div role="tablist" aria-label="Relatórios" className="mt-4 grid gap-2 sm:mt-6 sm:grid-cols-2 xl:grid-cols-4">
          {RELATORIOS.map(({ id, titulo, descricao, icone: Icone }) => (
            <button key={id} role="tab" type="button" aria-selected={rel === id} onClick={() => setRel(id)}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                rel === id ? 'border-electric-cobalt bg-lavender-mist' : 'border-linha bg-white hover:border-electric-cobalt/40'}`}>
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${rel === id ? 'bg-electric-cobalt text-white' : 'bg-faint-gray text-slate-gray'}`}>
                <Icone className="size-4.5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink-charcoal">{titulo}</span>
                <span className="block text-xs text-tinta-suave">{descricao}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 print:mt-0">
        {rel === 'resumo' && <RelResumo />}
        {rel === 'ausencias' && <RelAusencias />}
        {rel === 'pedidos' && <RelPedidos />}
        {rel === 'funcionarios' && <RelFuncionarios />}
      </div>
    </div>
  );
}
