import { db, save, upload } from './store.js';
import { label } from './logic.js';
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const say = t => document.querySelector('#status').textContent = t;
export const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });

export function form(c, fields, item, done) {
  const inputs = fields.map(([key, name, type, opt]) => {
    let input;
    if (type === 'area') input = el('textarea', { rows: 5 });
    else if (type === 'select') input = el('select', {}, ...opt.map(o => new Option(o)));
    else if (type === 'ref') input = el('select', {}, new Option('Aucun', ''), ...db[opt].filter(x => !x.deletedAt).map(x => new Option(label(x), x.id)));
    else if (type === 'checks') {
      input = el('div');
      const line = (s = {}) => input.insertBefore(el('div', { className: 'row' }, el('input', { type: 'checkbox', checked: !!s.done, ariaLabel: 'Faite' }), el('input', { value: s.title || '', ariaLabel: 'Sous-tâche' })), input.lastChild);
      input.append(button('Ajouter une sous-tâche', () => line()));
      (item[key] || []).forEach(line);
      return [key, type, input, el('fieldset', {}, el('legend', { textContent: name }), input)];
    }
    else input = el('input', { type });
    input.required = key === 'title' || key === 'name' || key === 'date';
    if (type !== 'file' && item[key]) input.value = item[key];
    return [key, type, input, el('label', {}, name, input)];
  });
  return el('form', { onsubmit: async e => {
    e.preventDefault();
    const next = { ...item, id: item.id || crypto.randomUUID(), updatedAt: new Date().toISOString() };
    try {
      for (const [key, type, input] of inputs) {
        if (type === 'checks') next[key] = [...input.querySelectorAll('.row')].map(r => ({ done: r.children[0].checked, title: r.children[1].value.trim() })).filter(s => s.title);
        else if (type !== 'file') next[key] = input.value.trim();
        else if (input.files[0]) {
          if (input.files[0].size > 3e6) return say('Fichier trop lourd : 3 Mo maximum.');
          say('Envoi du fichier…');
          next.file = await upload(input.files[0]);
        }
      }
    } catch (err) { return say('Envoi échoué : ' + err.message); }
    if (item.id) { const { history = [], ...before } = item; next.history = [before, ...history].slice(0, 5); }
    if (await save(c, l => item.id ? l.map(x => x.id === item.id ? next : x) : [next, ...l], say)) done();
  } }, ...inputs.map(i => i[3]), el('div', { className: 'row' }, el('button', { textContent: 'Enregistrer' }), button('Annuler', done)));
}
