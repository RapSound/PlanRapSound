// Correspondance entre les objets de l'interface et les tables Supabase.
export const PRIORITY = { Basse: 'low', Normale: 'normal', Haute: 'high' };
const day = v => v ? v + 'T12:00:00Z' : null;
const same = [v => v || null, v => v ?? ''];
const date = [day, v => v ? v.slice(0, 10) : ''];
const prio = [v => PRIORITY[v] || 'normal', v => Object.keys(PRIORITY).find(k => PRIORITY[k] === v) || 'Haute'];
const int = [v => v ? Number(v) : null, v => v ? String(v) : ''];
// table, colonnes { champ: [colonne, conversion] }, colonne JSON pour le reste, a des dossiers
export const TABLES = {
  artists: ['artists', { name: ['name'], notes: ['notes'] }, 'metadata'],
  projects: ['projects', { name: ['title'], notes: ['description'], status: ['status'], priority: ['priority', prio], due: ['due_date'] }, 'metadata', true],
  tasks: ['tasks', { title: ['title'], notes: ['description'], status: ['status'], priority: ['priority', prio], due: ['due_at', date], project: ['project_id'] }, 'metadata'],
  ideas: ['ideas', { title: ['title'], type: ['idea_type'], project: ['converted_project_id'] }, 'content', true],
  events: ['calendar_events', { title: ['title'], notes: ['description'], date: ['starts_at', date], type: ['event_type'], project: ['project_id'] }],
  resources: ['resources', { title: ['title'], notes: ['description'], url: ['source_url'], file: ['storage_path'] }, 'metadata', true],
  songs: ['songs', { title: ['title'], artist: ['artist_id'], album: ['album'], year: ['release_year', int], url: ['youtube_url'], notes: ['notes'] }, 'metadata'],
  notes: ['notes', { title: ['title'] }, 'content', true]
};
const SKIP = ['id', 'tags', 'folder', 'history', 'deletedAt', 'favorite', 'updatedAt', '_u'];
export function toRow(c, item) {
  const [, cols, json] = TABLES[c], row = { id: item.id }, rest = {};
  for (const [key, [col, conv = same]] of Object.entries(cols)) row[col] = conv[0](item[key]);
  for (const [key, v] of Object.entries(item)) if (!cols[key] && !SKIP.includes(key)) rest[key] = v;
  if (json) row[json] = rest;
  return row;
}
export function fromRow(c, row) {
  const [, cols, json] = TABLES[c], item = { ...(json && row[json]), id: row.id, _u: row.updated_at, updatedAt: row.updated_at };
  for (const [key, [col, conv = same]] of Object.entries(cols)) item[key] = conv[1](row[col]);
  return item;
}
const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
// Anciennes archives : identifiants non UUID remplacés, artistes reconnus par leur nom.
export function remap(data, artists) {
  const ids = new Map();
  for (const a of data.artists || []) {
    const name = a.name || a, found = artists.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (found) ids.set(a.id || name, found.id);
  }
  for (const list of Object.values(data)) for (const i of list) {
    const id = i.id || i.name || i;
    if (!ids.has(id) && !UUID.test(id)) ids.set(id, crypto.randomUUID());
  }
  const swap = v => ids.get(v) || v;
  return Object.fromEntries(Object.entries(data).map(([c, list]) => [c, list.map(i => {
    const o = typeof i === 'string' ? { name: i } : { ...i };
    o.id = swap(o.id || o.name);
    for (const k of ['project', 'artist']) if (o[k]) o[k] = swap(o[k]);
    return o;
  })]));
}
