import { db, save } from './store.js';
import { MODULES } from './schema.js';
import { label } from './logic.js';
import { el, say } from './ui.js';
export function board(c, redraw) {
  const statuses = MODULES[c][1].find(f => f[0] === 'status')[3];
  const move = async (id, status) => { await save(c, l => l.map(x => x.id === id ? { ...x, status } : x), say); redraw(); };
  return [el('h1', { textContent: MODULES[c][0] + ' en Kanban' }), el('a', { href: '#' + c, textContent: 'Vue liste' }),
    el('div', { className: 'board' }, ...statuses.map(status => el('section', {
      ondragover: e => e.preventDefault(),
      ondrop: e => { e.preventDefault(); const id = e.dataTransfer.getData('text'); if (db[c].some(x => x.id === id)) move(id, status); }
    }, el('h2', { textContent: status }), ...db[c].filter(i => !i.deletedAt && (i.status || statuses[0]) === status).map(i => {
      const select = el('select', { ariaLabel: 'Déplacer', onchange: e => move(i.id, e.target.value) }, ...statuses.map(s => new Option(s)));
      select.value = status;
      return el('article', { draggable: true, ondragstart: e => e.dataTransfer.setData('text', i.id) },
        el('a', { href: `#${c}/${encodeURIComponent(i.id)}`, textContent: label(i) }), select);
    }))))];
}
