import { gh, allowed, branch } from './_gh.js';
export default async function handler(req, res) {
  if (!allowed(req, res)) return;
  if (req.method === 'POST') {
    const { name, content } = req.body || {};
    if (typeof name !== 'string' || typeof content !== 'string' || content.length > 4e6) return res.status(400).json({ error: 'fichier refusé (3 Mo maximum)' });
    const path = `storage/${Date.now()}-${name.replace(/[^\w.-]/g, '_').slice(-80)}`;
    const w = await gh(path, { method: 'PUT', body: JSON.stringify({ message: 'studio: fichier', branch, content }) });
    return w.ok ? res.json({ path }) : res.status(502).json({ error: `GitHub (${w.status})` });
  }
  const { path } = req.query;
  if (!/^storage\/[\w.-]+$/.test(path || '')) return res.status(400).end();
  const r = await gh(path, { accept: 'application/vnd.github.raw+json' });
  if (!r.ok) return res.status(404).json({ error: 'fichier introuvable' });
  res.setHeader('content-type', 'application/octet-stream');
  res.end(Buffer.from(await r.arrayBuffer()));
}
