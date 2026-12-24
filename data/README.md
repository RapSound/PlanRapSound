# data/ — sauvegardes d'export

Ce dossier reçoit les exports de l'espace RapSound Studio
(`rapsound-studio-<timestamp>.json` et `.zip` générés depuis **Paramètres →
Exporter**).

> ⚠️ **Le workflow GitHub Pages nettoie les anciens dossiers du dépôt.**
> Avant chaque exécution, **copie ce dossier `data/` hors du dépôt** (artefact,
> dépôt séparé ou sauvegarde locale) : `src/`, `api/`, `data/`, `tests/` et
> `index.html` sont concernés par le remplacement lors de l'extraction de
> `rapsound-studio.zip`.

Les fichiers `.json` et `.zip` d'export sont ignorés par git (voir
`.gitignore`) pour ne jamais publier de données de production par inadvertance.
