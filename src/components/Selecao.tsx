'use client';

import { ChevronDown } from 'lucide-react';
import type { Opcao } from './Escolha';

/**
 * Lista suspensa simples, para campos com POUCAS opções fixas (até umas 8):
 * tipo de pedido, situação, motivo, tipo de acesso…
 * No celular abre o seletor do próprio aparelho, que é o mais fácil de tocar.
 * Para listas grandes (pessoas, unidades) ou que aceitam texto novo, use Escolha.
 *  - vazio: texto da opção "nenhuma" (ex.: "Todas"), que vale ''
 *  - placeholder: texto mostrado antes de escolher, quando a escolha é obrigatória
 */
export default function Selecao({
  valor, onChange, opcoes, vazio, placeholder = 'Escolha', rotulo, id, className = '', desabilitado = false, compacto = false,
}: {
  valor: string;
  onChange: (valor: string) => void;
  opcoes: Opcao[];
  vazio?: string;
  placeholder?: string;
  rotulo?: string;
  id?: string;
  className?: string;
  desabilitado?: boolean;
  compacto?: boolean;
}) {
  const semEscolha = vazio === undefined && !opcoes.some((o) => o.valor === valor);
  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        aria-label={rotulo}
        value={semEscolha ? '' : valor}
        disabled={desabilitado}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full appearance-none rounded-xl border border-linha bg-white pl-4 pr-10 text-sm outline-none transition-colors focus:border-electric-cobalt focus:ring-2 focus:ring-electric-cobalt/20 disabled:bg-faint-gray disabled:text-slate-gray ${
          semEscolha ? 'text-slate-gray/80' : 'text-ink-charcoal'} ${compacto ? 'min-h-[40px] py-2' : 'min-h-[44px] py-2.5'}`}
      >
        {vazio !== undefined ? <option value="">{vazio}</option> : semEscolha && <option value="" disabled>{placeholder}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>{o.detalhe && o.detalhe.length <= 30 ? `${o.rotulo} (${o.detalhe})` : o.rotulo}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-gray" aria-hidden />
    </div>
  );
}
