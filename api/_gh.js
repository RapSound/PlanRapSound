import { timingSafeEqual, createHash } from 'node:crypto';
const { GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH = 'main', STUDIO_PASSWORD } = process.env;
export const branch = GITHUB_BRANCH;
export const gh = (path, o = {}) => fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${path}${o.method ? '' : '?ref=' + branch}`,
  { ...o, headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: o.accept || 'application/vnd.github+json' } });
const hash = s => createHash('sha256').update(String(s)).digest();
export function allowed(req, res) {
  if (!GITHUB_TOKEN || !GITHUB_REPO || !STUDIO_PASSWORD) res.status(500).json({ error: 'variables d’environnement manquantes' });
  else if (!timingSafeEqual(hash(req.headers['x-studio-password']), hash(STUDIO_PASSWORD))) res.status(401).json({ error: 'mot de passe incorrect' });
  else return true;
}
