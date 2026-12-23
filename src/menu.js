import { el, button } from './ui.js';
const read = () => { try { return JSON.parse(localStorage.menu) || {}; } catch { return {}; } };
const links = () => [...document.querySelectorAll('nav a:not(.brand)')];
export function applyMenu() {
  const { order = [], hidden = [] } = read(), nav = document.querySelector('nav');
  const rank = a => { const n = order.indexOf(a.hash); return n < 0 ? 99 : n; };
  links().sort((a, b) => rank(a) - rank(b)).forEach(a => { a.hidden = hidden.includes(a.hash); nav.append(a); });
}
export function menuSettings(redraw) {
  const update = fn => { const s = { order: links().map(a => a.hash), hidden: read().hidden || [] }; fn(s); try { localStorage.menu = JSON.stringify(s); } catch {} applyMenu(); redraw(); };
  return el('div', {}, el('h2', { textContent: 'Menu (sur cet appareil)' }), ...links().map((a, n) => el('div', { className: 'row' },
    el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: !a.hidden, disabled: a.hash === '#settings',
      onchange: () => update(s => s.hidden = s.hidden.includes(a.hash) ? s.hidden.filter(h => h !== a.hash) : [...s.hidden, a.hash]) }), a.textContent),
    button('Monter', () => n && update(s => [s.order[n - 1], s.order[n]] = [s.order[n], s.order[n - 1]])))));
}
