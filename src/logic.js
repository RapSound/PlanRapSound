export const label = i => i.name || i.title || 'Sans titre';
export const normalize = list => list.map(i => typeof i === 'string' ? { id: i, name: i } : { ...i, id: i.id || i.youtubeId || crypto.randomUUID() });
export const matches = (item, q) => Object.values(item).join(' ').toLocaleLowerCase('fr').includes(q.toLocaleLowerCase('fr'));
// Fusion sans écrasement : un identifiant déjà présent est ignoré.
export const merge = (old, incoming) => [...old, ...normalize(incoming).filter(n => !old.some(o => o.id === n.id))];
