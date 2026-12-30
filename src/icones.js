import { CalendarCheck, CirclePlus, CreditCard, LayoutDashboard, LogOut, Monitor, Moon, Settings, Sun, Wallet } from 'lucide';

const mapa = {
  dashboard: LayoutDashboard,
  lancar: CirclePlus,
  faturas: CreditCard,
  fixas: CalendarCheck,
  ajustes: Settings,
  marca: Wallet,
  sol: Sun,
  lua: Moon,
  auto: Monitor,
  sair: LogOut,
};

export function ic(nome, tam = 18) {
  const filhos = mapa[nome].map(([tag, at]) => `<${tag} ${Object.entries(at).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  return `<svg class="ic" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${filhos}</svg>`;
}
