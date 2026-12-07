'use client';

import { useEffect } from 'react';

/**
 * Regra do sistema: Enter num campo pula para o próximo campo (como Tab).
 * No último campo de um formulário, o Enter envia (ex.: senha no login).
 *
 * Não interfere quando:
 *  - o campo já tratou o Enter (ex.: escolher a opção destacada numa lista, confirmar a senha da assinatura);
 *  - é texto de várias linhas (textarea), botão, caixa de marcar, busca ou arquivo;
 *  - o campo tem data-enter="livre".
 */
const PULA = 'input, select, textarea';
const IGNORA_TIPOS = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'search', 'range', 'color', 'image']);

function campos(escopo: ParentNode) {
  return [...escopo.querySelectorAll<HTMLElement>(PULA)].filter((el) => {
    const i = el as HTMLInputElement;
    if (i.disabled || i.readOnly || i.type === 'hidden' || IGNORA_TIPOS.has(i.type)) return false;
    if (el.closest('[aria-hidden="true"], [inert]')) return false;
    return el.getClientRects().length > 0; // visível
  });
}

export default function EnterProximo() {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      const alvo = e.target as HTMLElement | null;
      if (!alvo || !(alvo instanceof HTMLInputElement || alvo instanceof HTMLSelectElement)) return;
      if (alvo instanceof HTMLInputElement && IGNORA_TIPOS.has(alvo.type)) return;
      if (alvo.dataset.enter === 'livre') return;

      const form = alvo.closest('form');
      const escopo = form ?? alvo.closest('[role="dialog"], .dock-card, section, main') ?? document;
      const lista = campos(escopo);
      const proximo = lista[lista.indexOf(alvo) + 1];
      if (proximo) {
        e.preventDefault();
        proximo.focus();
        if (proximo instanceof HTMLInputElement && ['text', 'password', 'email', 'tel', 'number', ''].includes(proximo.type)) proximo.select();
      }
      // sem próximo campo: dentro de um <form> o navegador envia; fora, nada acontece
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);
  return null;
}
