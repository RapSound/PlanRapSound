// [clé, libellé, type, options] : ajouter un champ ici suffit.
const t = ['title', 'Titre', 'text'], tags = ['tags', 'Tags', 'text'], notes = ['notes', 'Notes', 'area'];
const project = ['project', 'Projet', 'ref', 'projects'], artist = ['artist', 'Artiste', 'ref', 'artists'];
export const MODULES = {
  projects: ['Projets', [['name', 'Nom', 'text'], ['status', 'Statut', 'select', ['Idée', 'À préparer', 'En cours', 'En attente', 'À vérifier', 'Terminé', 'Archivé']], ['priority', 'Priorité', 'select', ['Normale', 'Haute', 'Basse']], ['due', 'Échéance', 'date'], artist, ['notes', 'Description et notes', 'area'], tags]],
  tasks: ['Tâches', [t, ['status', 'Statut', 'select', ['À faire', 'En cours', 'Terminé']], ['priority', 'Priorité', 'select', ['Normale', 'Haute', 'Basse']], ['due', 'Échéance', 'date'], project, notes, tags]],
  ideas: ['Idées', [t, ['type', 'Type', 'select', ['Vidéo', 'Short', 'Blind Test', 'Karaoké', 'Série', 'Collaboration', 'Libre']], notes, artist, project, tags]],
  events: ['Calendrier', [t, ['date', 'Date', 'date'], ['type', 'Type', 'select', ['Publication', 'Préparation', 'Montage', 'Session', 'Échéance', 'Rappel']], project, notes]],
  resources: ['Bibliothèque', [t, ['url', 'Lien', 'url'], ['file', 'Fichier (3 Mo maximum)', 'file'], project, notes, tags]],
  artists: ['Artistes', [['name', 'Nom', 'text'], ['url', 'Lien', 'url'], notes, tags]],
  songs: ['Morceaux', [t, artist, ['album', 'Album', 'text'], ['year', 'Année', 'number'], ['url', 'Lien', 'url'], project, notes, tags]],
  notes: ['Carnet', [t, ['notes', 'Contenu', 'area'], project, tags]]
};

for (const [key, [, fields]] of Object.entries(MODULES)) {
  if (key === 'tasks' || key === 'projects') fields.push(['subtasks', 'Sous-tâches', 'checks']);
  if (['projects', 'ideas', 'resources', 'notes'].includes(key)) fields.push(['folder', 'Dossier (ex. Shorts/2015)', 'text']);
}
