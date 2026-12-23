import { gh, allowed, branch } from './_gh.js';
const NAMES = ['projects', 'tasks', 'ideas', 'notes', 'artists', 'songs', 'resources', 'events'];
export default async function handler(req, res) {
  if (!allowed(req, res)) return;
  const { c } = req.query;
  if (!NAMES.includes(c)) return res.status(400).json({ error: 'module inconnu' });
  const path = `data/${c}.json`;
  try {
    if (req.method === 'GET') {
      const r = await gh(path);
      if (r.status === 404) return res.json({ sha: null, items: [] });
      if (!r.ok) throw new Error(`lecture GitHub (${r.status})`);
      const f = await r.json();
      if (f.encoding !== 'base64') throw new Error('fichier de plus de 1 Mo, non géré');
      return res.json({ sha: f.sha, items: JSON.parse(Buffer.from(f.content, 'base64').toString()) });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'méthode refusée' });
    const { sha, items } = req.body || {};
    if (!Array.isArray(items) || !items.every(i => i && typeof i.id === 'string')) return res.status(400).json({ error: 'données invalides' });
    const text = JSON.stringify(items, null, 1);
    if (Buffer.byteLength(text) > 900000) return res.status(413).json({ error: 'limite de 900 Ko atteinte' });
    const w = await gh(path, { method: 'PUT', body: JSON.stringify({ message: `studio: ${c}`, branch, sha: sha || undefined, content: Buffer.from(text).toString('base64') }) });
    if (w.status === 409 || w.status === 422) return res.status(409).json({ error: 'conflit de version' });
    if (!w.ok) throw new Error(`écriture GitHub (${w.status})`);
    res.json({ sha: (await w.json()).content.sha, items });
  } catch (e) { res.status(500).json({ error: e.message }); }
}
