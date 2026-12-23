import { db, save, fileBytes, supabase, upload, loadLayout, saveLayout } from './store.js';
import { MODULES } from './schema.js';
import { label, matches, merge } from './logic.js';
import { el, say, button, form } from './ui.js';
import { remap } from './map.js';
import { zip, firstEntry, entries } from './zip.js';
import { menuSettings } from './menu.js';
const live = c => db[c].filter(x => !x.deletedAt);
const today = () => new Date().toLocaleDateString('sv');
const patch = (c, id, data) => save(c, l => l.map(x => x.id === id ? { ...x, ...data } : x), say);
const row = (c, i, ...actions) => el('li', {}, el('a', { href: `#${c}/${encodeURIComponent(i.id)}`, textContent: label(i) }),
  el('small', { textContent: [i.status, i.type, i.due || i.date].filter(Boolean).join(', ') }), ...actions);
const list = (items, empty) => items.length ? el('ul', {}, ...items) : el('p', { textContent: empty });

async function download(path) {
  let bytes;
  try { bytes = await fileBytes(path); } catch { return say('Téléchargement impossible.'); }
  const a = el('a', { href: URL.createObjectURL(new Blob([bytes])), download: path.split('/').pop() });
  a.click(); URL.revokeObjectURL(a.href);
}
export function module(c, id, redraw) {
  const [name, fields] = MODULES[c];
  const back = () => { location.hash = c; redraw(); };
  if (id) {
    const item = db[c].find(x => x.id === id) || {};
    const extra = [];
    if (item.file) extra.push(button('Télécharger le fichier', () => download(item.file)));
    if (/^https?:\/\//.test(item.url)) extra.push(el('a', { href: item.url, target: '_blank', rel: 'noopener', textContent: 'Ouvrir le lien' }));
    if (c === 'ideas' && item.id && !item.project) extra.push(button('Transformer en projet', async () => {
      const p = { id: crypto.randomUUID(), name: item.title, notes: item.notes, artist: item.artist, status: 'À préparer' };
      if (await save('projects', l => [p, ...l], say) && await patch('ideas', item.id, { project: p.id })) location.hash = 'projects/' + p.id;
    }));
    if (c === 'projects' && item.id) {
      const tasks = live('tasks').filter(t => t.project === item.id), n = tasks.filter(t => t.status === 'Terminé').length;
      extra.push(el('progress', { value: n, max: tasks.length || 1 }), el('p', { textContent: `${n} tâche(s) terminée(s) sur ${tasks.length}` }),
        list(tasks.map(t => row('tasks', t)), 'Aucune tâche liée. Crée une tâche et choisis ce projet.'));
    }
    return [el('h1', { textContent: item.id ? label(item) : 'Nouvel élément' }), ...extra, form(c, fields, item, back),
      ...(item.history || []).map(v => button(`Restaurer la version du ${new Date(v.updatedAt || Date.now()).toLocaleString('fr')}`, async () => {
        const { history, ...now } = item;
        if (await save(c, l => l.map(x => x.id === item.id ? { ...v, updatedAt: new Date().toISOString(), history: [now, ...history].slice(0, 5) } : x), say)) redraw();
      }))];
  }
  const box = el('div'), search = el('input', { type: 'search', placeholder: 'Filtrer', oninput: () => draw() });
  const folders = [...new Set(live(c).map(i => i.folder).filter(Boolean))].sort();
  const folder = el('select', { ariaLabel: 'Dossier', onchange: () => draw() }, new Option('Tous les dossiers', ''), ...folders.map(f => new Option(f)));
  const draw = () => box.replaceChildren(list(live(c).filter(i => matches(i, search.value) && (!folder.value || i.folder === folder.value || i.folder?.startsWith(folder.value + '/'))).map(i =>
    row(c, i, button(i.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris', async () => { await patch(c, i.id, { favorite: !i.favorite }); redraw(); }), button('Corbeille', async () => { await patch(c, i.id, { deletedAt: new Date().toISOString() }); redraw(); }))), 'Rien ici pour le moment.'));
  draw();
  return [el('h1', { textContent: name }), el('a', { href: `#${c}/new`, textContent: 'Ajouter' }), ...(c === 'projects' || c === 'tasks' ? [el('a', { href: `#${c}/board`, textContent: 'Vue Kanban' })] : []), search, folder, box];
}
export function dashboard() {
  const open = live('tasks').filter(t => t.status !== 'Terminé');
  const blocks = {
    favoris: ['Favoris', Object.keys(MODULES).flatMap(c => live(c).filter(i => i.favorite).map(i => [c, i]))],
    retard: ['Tâches en retard', open.filter(t => t.due && t.due < today()).map(i => ['tasks', i])],
    taches: ['Tâches à faire', open.map(i => ['tasks', i])],
    projets: ['Projets en cours', live('projects').filter(p => !['Terminé', 'Archivé'].includes(p.status)).map(i => ['projects', i])],
    agenda: ['Prochains événements', live('events').filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).map(i => ['events', i])],
    idees: ['Dernières idées', live('ideas').map(i => ['ideas', i])]
  };
  const box = el('div');
  let layout = {};
  const draw = () => {
    const saved = (layout.order || []).filter(k => blocks[k]);
    const order = [...saved, ...Object.keys(blocks).filter(k => !saved.includes(k))], hidden = layout.hidden || [];
    const update = async next => {
      try { await saveLayout({ ...layout, order, hidden, ...next }); layout = { ...layout, order, hidden, ...next }; draw(); say('Disposition enregistrée.'); }
      catch (e) { say('Disposition non enregistrée : ' + e.message); }
    };
    box.replaceChildren(...order.map((k, n) => {
      const [title, items] = blocks[k], off = hidden.includes(k);
      return el('section', {}, el('h2', { textContent: title }),
        ...(off ? [] : [list(items.slice(0, 6).map(([c, i]) => row(c, i)), 'Rien à signaler.')]),
        el('div', { className: 'row' }, button(off ? 'Afficher' : 'Masquer', () => update({ hidden: off ? hidden.filter(h => h !== k) : [...hidden, k] })),
          ...(n ? [button('Monter', () => { const o = [...order]; [o[n - 1], o[n]] = [o[n], o[n - 1]]; update({ order: o }); })] : [])));
    }));
  };
  loadLayout().then(l => { layout = l; draw(); }).catch(e => { say('Disposition non chargée : ' + e.message); draw(); });
  return [el('h1', { textContent: 'Tableau de bord' }), box];
}
let day = today(), mode = 'Mois';
export function calendar(redraw) {
  const entries = [...live('events').map(i => ['events', i, i.date]), ...['tasks', 'projects'].flatMap(c => live(c).map(i => [c, i, i.due]))];
  const first = new Date(day + 'T12:00');
  if (mode === 'Mois') first.setDate(1);
  if (mode === 'Semaine') first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  const count = mode === 'Jour' ? 1 : mode === 'Semaine' ? 7 : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = mode === 'Mois' ? Array.from({ length: (first.getDay() + 6) % 7 }, () => el('div')) : [];
  for (let n = 0; n < count; n++) {
    const d = new Date(first); d.setDate(d.getDate() + n);
    const date = d.toLocaleDateString('sv');
    cells.push(el('div', {}, mode === 'Mois' ? String(d.getDate()) : d.toLocaleDateString('fr', { weekday: 'long', day: 'numeric', month: 'long' }),
      ...entries.filter(e => e[2] === date).map(([c, i]) => el('a', { href: `#${c}/${encodeURIComponent(i.id)}`, textContent: label(i) }))));
  }
  const view = el('select', { ariaLabel: 'Vue', onchange: e => { mode = e.target.value; redraw(); } }, ...['Jour', 'Semaine', 'Mois'].map(m => new Option(m)));
  view.value = mode;
  return [el('h1', { textContent: 'Calendrier' }), el('a', { href: '#events/new', textContent: 'Ajouter un événement' }), view,
    el('input', { type: 'date', value: day, ariaLabel: 'Date', onchange: e => { day = e.target.value || day; redraw(); } }),
    el('div', { className: mode === 'Mois' ? 'month' : 'month days' }, ...cells)];
}
export function search() {
  const out = el('div');
  return [el('h1', { textContent: 'Recherche' }), el('input', { type: 'search', placeholder: 'Chercher partout', oninput: e => {
    const q = e.target.value.trim();
    out.replaceChildren(...(q ? Object.keys(MODULES).flatMap(c => {
      const found = live(c).filter(i => matches(i, q));
      return found.length ? [el('h2', { textContent: MODULES[c][0] }), list(found.map(i => row(c, i)))] : [];
    }) : []));
  } }), out];
}
export function trash(redraw) {
  const items = Object.keys(MODULES).flatMap(c => db[c].filter(x => x.deletedAt).map(i => el('li', {}, `${MODULES[c][0]} : ${label(i)}`,
    button('Restaurer', async () => { await patch(c, i.id, { deletedAt: '' }); redraw(); }),
    button('Supprimer définitivement', async () => { if (confirm('Supprimer définitivement ?')) { await save(c, l => l.filter(x => x.id !== i.id), say); redraw(); } }))));
  return [el('h1', { textContent: 'Corbeille' }), list(items, 'La corbeille est vide.')];
}
export function settings(redraw) {
  const exportZip = async () => {
    say('Préparation de l’archive…');
    try {
      const files = [['data.json', new TextEncoder().encode(JSON.stringify({ format: 1, data: db }))]];
      for (const { file } of db.resources.filter(r => r.file)) {
        files.push([file, await fileBytes(file)]);
      }
      const a = el('a', { href: URL.createObjectURL(new Blob(zip(files))), download: `rapsound-${today()}.zip` });
      a.click(); URL.revokeObjectURL(a.href); say('Archive prête.');
    } catch (e) { say('Export impossible : ' + e.message); }
  };
  const exportAll = () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ format: 1, data: db })], { type: 'application/json' })), download: `rapsound-${today()}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  };
  const importFile = el('input', { type: 'file', accept: '.json,.zip', onchange: async e => {
    try {
      const chosen = e.target.files[0], isZip = chosen.name.endsWith('.zip');
      const buffer = isZip ? await chosen.arrayBuffer() : null;
      let { format, data } = JSON.parse(isZip ? firstEntry(buffer) : await chosen.text());
      if (format !== 1) throw new Error('format inconnu');
      data = remap(data, db.artists);
      const todo = ['artists', 'projects', 'tasks', 'ideas', 'events', 'resources', 'songs', 'notes'].map(c => [c, merge(db[c], data[c] || []).length - db[c].length]).filter(x => x[1]);
      if (!todo.length) return say('Rien de nouveau dans cette archive.');
      if (!confirm('Ajouter :\n' + todo.map(([c, n]) => `${MODULES[c][0]} : ${n}`).join('\n'))) return;
      // Les fichiers joints sont renvoyés dans le stockage du compte avant les fiches.
      if (isZip) {
        const files = entries(buffer);
        for (const r of data.resources || []) if (r.file && files.has(r.file) && !db.resources.some(x => x.id === r.id)) {
          say('Envoi des fichiers…');
          r.file = await upload(new File([files.get(r.file)], r.file.split('/').pop().replace(/^\d+-/, '')));
        }
      }
      for (const [c] of todo) if (!await save(c, l => merge(l, data[c]), say)) return;
      say('Importation terminée.');
    } catch (err) { say('Importation impossible : ' + err.message); }
  } });
  return [el('h1', { textContent: 'Paramètres' }), button('Exporter les données (JSON)', exportAll), button('Exporter tout (ZIP avec fichiers)', exportZip), menuSettings(redraw),
    el('label', {}, 'Importer (ajoute sans remplacer)', importFile),
    button('Se déconnecter', () => { supabase.auth.signOut().then(() => location.reload()); })];
}
