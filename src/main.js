import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './tokens.css';
import './base.css';
import './app.css';
import { registerSW } from 'virtual:pwa-register';
import { ic } from './icones.js';
import { iniciarTema, atualizarTema, seletorTema } from './tema.js';
import { supabase } from './supabase.js';
import { TELAS } from './telas.js';

registerSW({ immediate: true });
iniciarTema();

let usuario = null; // id do usuário cuja tela está montada
export let membro = null; // { pessoa, nome } de quem está logado

const telaCheia = html => { document.body.innerHTML = `<main class="tela-cheia"><div class="login">${html}</div></main>`; };

function mostrarLogin() {
  telaCheia(`
    <h1>Financeiro</h1>
    <p class="subtitulo">Entre com o seu e-mail e senha.</p>
    <form>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required /></label>
      <label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required /></label>
      <p class="sheet-erro" role="alert"></p>
      <button class="btn pri">Entrar</button>
    </form>`);
  const form = document.querySelector('form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const botao = form.querySelector('button');
    const erro = form.querySelector('.sheet-erro');
    botao.disabled = true;
    erro.textContent = '';
    const { error } = await supabase.auth.signInWithPassword({ email: form.email.value.trim(), password: form.senha.value });
    if (!error) return;
    botao.disabled = false;
    erro.textContent = error.code === 'invalid_credentials' ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Verifique a conexão.';
  });
}

function mostrarAviso(texto) {
  telaCheia(`
    <h1>Sem acesso</h1>
    <p class="subtitulo">${texto}</p>
    <form><button type="button" class="btn pri" data-recarregar>Tentar de novo</button><button type="button" class="btn sec" data-sair>Sair</button></form>`);
}

function mostrarApp() {
  document.body.innerHTML = `
    <aside class="lateral" aria-label="Barra lateral">
      <div class="marca-app"><span class="marca-icone">${ic('marca')}</span><span>Financeiro</span></div>
      <nav class="nav" aria-label="Navegação">${TELAS.map(t =>
        `<a class="item" href="#${t.id}" data-tela="${t.id}">${ic(t.icone)}<span data-curto="${t.curto || t.nome}">${t.nome}</span></a>`).join('')}</nav>
      <div class="lateral-rodape">
        ${seletorTema()}
        <button type="button" class="item" data-sair>${ic('sair')}<span>Sair</span></button>
      </div>
    </aside>
    <main id="app">
      <header class="topo"></header>
      <div class="corpo" id="conteudo"></div>
    </main>`;
  rotear();
}

function rotear() {
  const conteudo = document.getElementById('conteudo');
  if (!conteudo) return;
  const tela = TELAS.find(t => t.id === location.hash.slice(1)) || TELAS[0];
  document.querySelectorAll('[data-tela]').forEach(a => {
    const ativo = a.dataset.tela === tela.id;
    a.classList.toggle('ativo', ativo);
    if (ativo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.querySelector('.topo').innerHTML = `<nav class="migalhas" aria-label="Você está em"><span class="migalha atual">${tela.nome}</span></nav>`;
  conteudo.innerHTML = `
    <div class="entra">
      <div class="titulo-linha anima"><h1>${tela.nome}</h1></div>
      <div class="cartao vazio st" style="--i:1">
        <div class="vazio-icone">${ic(tela.icone, 28)}</div>
        <p class="vazio-titulo">Em construção</p>
        <p class="vazio-texto">${tela.texto}</p>
      </div>
      ${tela.id === 'ajustes' ? `<div class="cartao conta-celular">${seletorTema()}<button type="button" class="btn sec" data-sair>${ic('sair')}Sair</button></div>` : ''}
    </div>`;
  atualizarTema();
}

async function entrar(sessao) {
  const id = sessao?.user.id ?? 'fora';
  if (id === usuario) return;
  usuario = id;
  membro = null;
  if (!sessao) return mostrarLogin();
  const { data, error } = await supabase.from('fin_membros').select('pessoa, nome').eq('user_id', id).maybeSingle();
  if (error) return mostrarAviso('Não foi possível consultar o banco. Confira a conexão e se o SQL das tabelas já foi rodado.');
  if (!data) return mostrarAviso('Este usuário não está na lista de membros.');
  membro = data;
  mostrarApp();
}

addEventListener('hashchange', rotear);
document.addEventListener('click', e => {
  if (e.target.closest('[data-sair]')) supabase.auth.signOut({ scope: 'local' });
  if (e.target.closest('[data-recarregar]')) location.reload();
});
// setTimeout: não chamar o Supabase de dentro do callback de autenticação (trava o cliente)
supabase.auth.onAuthStateChange((_evento, sessao) => setTimeout(() => entrar(sessao), 0));
