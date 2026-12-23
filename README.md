# RapSound Studio

Données et fichiers dans Supabase (projet `dznuysfbyaxubhdtnoiw`), code sur GitHub.

1. Servir le dossier : `npx serve .` en local, ou Vercel.
2. « Créer mon compte » : l’espace de travail est créé automatiquement.
3. Supabase, Authentication : régler l’URL du site, puis désactiver les nouvelles inscriptions une fois ton compte créé.
4. Reprendre les anciennes données : exporter en ZIP ou JSON depuis l’ancienne version, puis Paramètres, Importer.

Tests : `npm test`.

`api/`, `data/` et `src/store.github.js` sont conservés pour revenir en arrière ; à retirer après validation.

Limites : les enregistrements touchant plusieurs tables ne sont pas atomiques ; les fichiers joints se restaurent depuis un ZIP, pas depuis un JSON ; les artistes du catalogue sont en lecture seule.
