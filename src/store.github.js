import { MODULES } from './schema.js';
import { normalize } from './logic.js';
export const db = {}, sha = {};
export const auth = () => ({ 'content-type': 'application/json', 'x-studio-password': sessionStorage.pass || '' });
export async function call(url, options = {}) {
  const r = await fetch(url, { ...options, headers: auth() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || r.status), { status: r.status });
  return d;
}
export async function load(c) {
  const d = await call('/api/data?c=' + c);
  sha[c] = d.sha; db[c] = normalize(d.items);
}
export const loadAll = () => Promise.all(Object.keys(MODULES).map(load));
let queue = Promise.resolve();
// Les écritures passent une par une ; l'état local ne change qu'après confirmation.
export function save(c, change, say) {
  return queue = queue.then(async () => {
    say('Enregistrement…');
    try {
      const d = await call('/api/data?c=' + c, { method: 'PUT', body: JSON.stringify({ sha: sha[c], items: change(structuredClone(db[c])) }) });
      sha[c] = d.sha; db[c] = d.items; say('Enregistré sur GitHub.'); return true;
    } catch (e) {
      if (e.status === 409) { await load(c).catch(() => {}); say('Conflit : version récente rechargée, refais la modification.'); }
      else say('Non enregistré : ' + e.message);
      return false;
    }
  });
}
// Reprend les tâches de l'ancienne version, rangées dans les projets.
export async function migrate(say) {
  const old = db.projects.flatMap(p => (p.tasks || []).map(t => ({ id: t.id, title: t.title, project: p.id, status: t.done ? 'Terminé' : 'À faire' })));
  if (!old.length) return;
  if (await save('tasks', l => [...l, ...old.filter(o => !l.some(t => t.id === o.id))], say))
    await save('projects', l => l.map(({ tasks, ...p }) => p), say);
}
