'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const CHAVE = 'siger-tema';

/** Lê o tema salvo (o script no <head> já aplicou antes da tela aparecer) */
function temaAtual(): 'claro' | 'escuro' {
  return typeof document !== 'undefined' && document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro';
}

/** Botão da lua/sol: troca entre tema claro e escuro e lembra a escolha neste aparelho */
export default function BotaoTema({ className = '' }: { className?: string }) {
  const [tema, setTema] = useState<'claro' | 'escuro'>('claro');
  useEffect(() => setTema(temaAtual()), []);

  function trocar() {
    const novo = tema === 'escuro' ? 'claro' : 'escuro';
    if (novo === 'escuro') document.documentElement.dataset.tema = 'escuro';
    else delete document.documentElement.dataset.tema;
    try { localStorage.setItem(CHAVE, novo); } catch { /* navegador sem armazenamento: vale só nesta visita */ }
    setTema(novo);
  }

  const escuro = tema === 'escuro';
  return (
    <button type="button" onClick={trocar} aria-pressed={escuro}
      title={escuro ? 'Usar tema claro' : 'Usar tema escuro'} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}
      className={className}>
      {escuro ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}

/** Script do <head>: aplica o tema salvo antes de desenhar a tela (evita piscar branco) */
export const SCRIPT_TEMA = `try{if(localStorage.getItem('${CHAVE}')==='escuro')document.documentElement.dataset.tema='escuro'}catch(e){}`;
