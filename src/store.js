import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { TABLES, toRow, fromRow } from './map.js';
// Clé publique : la protection des données vient des règles RLS.
export const supabase = createClient('https://dznuysfbyaxubhdtnoiw.supabase.co', 'sb_publishable_8tcl70w8mv-9TA6gxOYbmA_Gbt9V6wm');
export const db = {};
let uid, workspace;
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const all = async table => {
  const rows = [];
  for (let from = 0; ; from += 1000) { const page = ok(await supabase.from(table).select('*').order('id').range(from, from + 999)); rows.push(...page); if (page.length < 1000) return rows; }
};
let folders = [], tags = [], links = [], trashed = [], versions = [], favorites = [];
const path = id => { const f = folders.find(x => x.id === id); return f ? (f.parent_id ? path(f.parent_id) + '/' : '') + f.name : ''; };
const meta = async () => [folders, tags, links, trashed, versions, favorites] = await Promise.all(['folders', 'tags', 'entity_tags', 'trash', 'content_versions', 'favorites'].map(all));
async function read(c) {
  db[c] = (await all(TABLES[c][0])).map(row => {
    const item = fromRow(c, row), of = x => x.entity_type === c && x.entity_id === row.id;
    if (row.folder_id) item.folder = path(row.folder_id);
    const names = links.filter(of).map(l => tags.find(t => t.id === l.tag_id)?.name).filter(Boolean);
    if (names.length) item.tags = names.join(', ');
    item.favorite = favorites.some(of);
    item.deletedAt = trashed.find(of)?.deleted_at || '';
    item.history = versions.filter(of).sort((a, b) => b.version_number - a.version_number).slice(0, 5).map(v => v.snapshot);
    return item;
  }).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}
export async function loadAll() {
  uid = ok(await supabase.auth.getUser()).user.id;
  workspace = ok(await supabase.from('workspaces').select('id').eq('owner_id', uid).limit(1))[0]?.id;
  if (!workspace) throw new Error('aucun espace de travail pour ce compte');
  await meta();
  await Promise.all(Object.keys(TABLES).map(read));
}
async function folderId(full) {
  let parent = null;
  for (const name of (full || '').split('/').map(s => s.trim()).filter(Boolean)) {
    let f = folders.find(x => x.name === name && x.parent_id === parent);
    if (!f) folders.push(f = ok(await supabase.from('folders').insert({ owner_id: uid, workspace_id: workspace, parent_id: parent, name }).select().single()));
    parent = f.id;
  }
  return parent;
}
async function setTags(c, id, text) {
  ok(await supabase.from('entity_tags').delete().eq('entity_type', c).eq('entity_id', id));
  for (const name of new Set((text || '').split(',').map(s => s.trim()).filter(Boolean))) {
    let t = tags.find(x => x.name === name);
    if (!t) tags.push(t = ok(await supabase.from('tags').insert({ owner_id: uid, workspace_id: workspace, name }).select().single()));
    ok(await supabase.from('entity_tags').insert({ owner_id: uid, tag_id: t.id, entity_type: c, entity_id: id }));
  }
}
const clean = ({ history, _u, ...i }) => i;
async function write(c, item, old) {
  const [table, , , hasFolder] = TABLES[c], key = { owner_id: uid, entity_type: c, entity_id: item.id };
  const content = i => JSON.stringify({ ...clean(i), deletedAt: 0, favorite: 0, updatedAt: 0 });
  if (!old || content(old) !== content(item)) {
    const row = toRow(c, item);
    if (hasFolder) row.folder_id = await folderId(item.folder);
    if (!old) ok(await supabase.from(table).insert({ ...row, owner_id: uid, workspace_id: workspace }));
    else {
      // La date de version empêche d'écraser une modification faite ailleurs.
      let q = supabase.from(table).update(row).eq('id', item.id);
      if (old._u) q = q.eq('updated_at', old._u);
      if (!ok(await q.select('id')).length) throw new Error('élément modifié ailleurs, ou artiste du catalogue en lecture seule');
      const last = versions.filter(v => v.entity_type === c && v.entity_id === item.id).reduce((n, v) => Math.max(n, v.version_number), 0);
      ok(await supabase.from('content_versions').insert({ ...key, version_number: last + 1, snapshot: clean(old) }));
    }
    if ((old?.tags || '') !== (item.tags || '')) await setTags(c, item.id, item.tags);
  }
  if (!!old?.favorite !== !!item.favorite) {
    if (item.favorite) ok(await supabase.from('favorites').insert(key));
    else ok(await supabase.from('favorites').delete().eq('entity_type', c).eq('entity_id', item.id));
  }
  if (!!old?.deletedAt !== !!item.deletedAt) {
    if (item.deletedAt) ok(await supabase.from('trash').insert({ ...key, snapshot: clean(item), deleted_at: item.deletedAt }));
    else ok(await supabase.from('trash').delete().eq('entity_type', c).eq('entity_id', item.id));
  }
}
let queue = Promise.resolve();
export function save(c, change, say) {
  return queue = queue.then(async () => {
    say('Enregistrement…');
    let message = 'Enregistré dans Supabase.', success = true;
    try {
      const next = change(structuredClone(db[c]));
      for (const item of next) await write(c, item, db[c].find(o => o.id === item.id));
      for (const old of db[c].filter(o => !next.some(n => n.id === o.id))) {
        if (!ok(await supabase.from(TABLES[c][0]).delete().eq('id', old.id).select('id')).length) throw new Error('suppression refusée');
        for (const t of ['trash', 'entity_tags', 'content_versions', 'favorites']) ok(await supabase.from(t).delete().eq('entity_type', c).eq('entity_id', old.id));
      }
    } catch (e) { success = false; message = 'Échec, vérifie avant de recommencer : ' + e.message; }
    try { await meta(); await read(c); } catch { success = false; message = 'Rechargement impossible : actualise la page.'; }
    say(message); return success;
  });
}
export async function upload(file) {
  const target = `${uid}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_').slice(-80)}`;
  ok(await supabase.storage.from('rapsound-assets').upload(target, file));
  return target;
}
export const fileBytes = async p => new Uint8Array(await ok(await supabase.storage.from('rapsound-assets').download(p)).arrayBuffer());
export const loadLayout = async () => ok(await supabase.from('dashboard_layouts').select('layout').eq('owner_id', uid).maybeSingle())?.layout || {};
export const saveLayout = async layout => ok(await supabase.from('dashboard_layouts').upsert({ owner_id: uid, layout }, { onConflict: 'owner_id' }));
