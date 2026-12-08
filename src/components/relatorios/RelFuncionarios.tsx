'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useConsulta } from '@/lib/cacheTela';
import { buscarTudo } from '@/lib/buscarTudo';
import { baixarCSV } from '@/lib/csv';
import { normalizar } from '@/lib/formato';
import { PAPEIS, type Papel } from '@/lib/types';
import { Aviso } from '@/components/ui';
import Escolha from '@/components/Escolha';
import { FolhaRelatorio, Grupo, tabRel, tdRel, thRel } from './Folha';

type Pessoa = {
  id: string; nome: string; matricula: string | null; cargo: string | null; papel: Papel; ativo: boolean; fluxo_id: string | null;
  unidade: { nome: string } | null;
};

/** Quem está cadastrado em cada unidade, com cargo, acesso e fluxo de assinatura */
export default function RelFuncionarios() {
  const supabase = useMemo(() => createClient(), []);
  const [fUnidade, setFUnidade] = useState('');
  const [fCargo, setFCargo] = useState('');
  const [comInativos, setComInativos] = useState(false);

  const { dados, erro } = useConsulta('rel-funcionarios', async () => {
    const [p, f] = await Promise.all([
      buscarTudo((de, ate) => supabase.from('perfis')
        .select('id, nome, matricula, cargo, papel, ativo, fluxo_id, unidade:unidades!perfis_unidade_id_fkey(nome)')
        .order('nome').order('id').range(de, ate)),
      supabase.from('fluxos').select('id, nome'),
    ]);
    if (p.error) throw new Error(p.error.message ?? 'Erro ao carregar os funcionários.');
    return { pessoas: (p.data ?? []) as unknown as Pessoa[], fluxos: new Map((f.data ?? []).map((x) => [x.id as string, x.nome as string])) };
  });

  const unidadeDe = (p: Pessoa) => p.unidade?.nome ?? 'Sede';
  const base = useMemo(() => (dados?.pessoas ?? []).filter((p) => comInativos || p.ativo), [dados, comInativos]);
  const unidades = useMemo(() => [...new Set(base.map(unidadeDe))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [base]);
  const cargos = useMemo(() => [...new Set(base.map((p) => p.cargo?.trim() || 'Sem cargo'))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [base]);
  const lista = useMemo(() => base.filter((p) => (!fUnidade || unidadeDe(p) === fUnidade)
    && (!fCargo || normalizar(p.cargo?.trim() || 'Sem cargo') === normalizar(fCargo))), [base, fUnidade, fCargo]);
  const grupos = useMemo(() => {
    const g = new Map<string, Pessoa[]>();
    for (const p of lista) {
      const u = unidadeDe(p);
      if (!g.has(u)) g.set(u, []);
      g.get(u)!.push(p);
    }
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [lista]);

  const fluxo = (p: Pessoa) => (p.fluxo_id ? dados?.fluxos.get(p.fluxo_id) ?? '' : 'Sem fluxo');
  const filtros = [fUnidade || 'todas as unidades', fCargo ? `cargo ${fCargo}` : 'todos os cargos', comInativos ? 'inclui inativos' : 'só ativos'].join(', ');

  function exportar() {
    baixarCSV('funcionarios-por-unidade.csv', ['Unidade', 'Nome', 'Matrícula', 'Cargo', 'Acesso', 'Fluxo de assinatura', 'Situação'],
      lista.map((p) => [unidadeDe(p), p.nome, p.matricula, p.cargo, PAPEIS[p.papel]?.rotulo ?? p.papel, fluxo(p), p.ativo ? 'Ativo' : 'Inativo']));
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Escolha valor={fUnidade} onChange={setFUnidade} vazio="Todas as unidades" rotulo="Unidade" compacto placeholder="Digite a unidade"
          className="w-full sm:w-64" opcoes={unidades.map((u) => ({ valor: u, rotulo: u }))} />
        <Escolha valor={fCargo} onChange={setFCargo} vazio="Todos os cargos" rotulo="Cargo" compacto placeholder="Digite o cargo"
          className="w-full sm:w-56" opcoes={cargos.map((c) => ({ valor: c, rotulo: c }))} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={comInativos} onChange={(e) => setComInativos(e.target.checked)} className="size-4 accent-electric-cobalt" />
          Incluir inativos
        </label>
      </div>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}

      <FolhaRelatorio titulo="Funcionários por unidade" filtros={`${filtros}. Total: ${lista.length}.`} carregando={!dados} onCSV={exportar}>
        {grupos.length === 0 && <p className="text-sm">Nenhum funcionário encontrado.</p>}
        {grupos.map(([unidade, ps]) => (
          <Grupo key={unidade} titulo={unidade} total={ps.length}>
            <table className={tabRel}>
              <thead>
                <tr>
                  <th className={thRel}>Nome</th><th className={thRel}>Matrícula</th><th className={thRel}>Cargo</th>
                  <th className={thRel}>Acesso</th><th className={thRel}>Fluxo de assinatura</th>
                  {comInativos && <th className={thRel}>Situação</th>}
                </tr>
              </thead>
              <tbody>
                {ps.map((p) => (
                  <tr key={p.id}>
                    <td className={tdRel}>{p.nome}</td>
                    <td className={tdRel}>{p.matricula}</td>
                    <td className={tdRel}>{p.cargo}</td>
                    <td className={tdRel}>{PAPEIS[p.papel]?.rotulo ?? p.papel}</td>
                    <td className={tdRel}>{fluxo(p)}</td>
                    {comInativos && <td className={tdRel}>{p.ativo ? 'Ativo' : 'Inativo'}</td>}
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
