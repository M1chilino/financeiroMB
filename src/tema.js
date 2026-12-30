import { ic } from './icones.js';

const CHAVE = 'fin-tema';
const OPCOES = [['auto', 'auto', 'Tema automático'], ['claro', 'sol', 'Tema claro'], ['escuro', 'lua', 'Tema escuro']];
const escuroSistema = matchMedia('(prefers-color-scheme: dark)');

const temaAtual = () => localStorage.getItem(CHAVE) || 'auto';

function aplicar() {
  const tema = temaAtual();
  const raiz = document.documentElement;
  if (tema === 'auto') delete raiz.dataset.tema;
  else raiz.dataset.tema = tema;
  const escuro = tema === 'escuro' || (tema === 'auto' && escuroSistema.matches);
  document.querySelector('meta[name="theme-color"]').content = escuro ? '#1c1c1e' : '#f5f5f7';
  document.querySelectorAll('[data-tema-opcao]').forEach(b => b.setAttribute('aria-pressed', b.dataset.temaOpcao === tema));
}

export const seletorTema = () => `<div class="tema" role="group" aria-label="Tema">${OPCOES.map(([v, i, r]) =>
  `<button type="button" data-tema-opcao="${v}" aria-label="${r}" title="${r}">${ic(i, 16)}</button>`).join('')}</div>`;

export function iniciarTema() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tema-opcao]');
    if (!b) return;
    localStorage.setItem(CHAVE, b.dataset.temaOpcao);
    aplicar();
  });
  escuroSistema.addEventListener('change', aplicar);
  aplicar();
}

export { aplicar as atualizarTema };
