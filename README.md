# RapSound Studio

Espace de production personnel de la chaîne **RapSound** (rap français) :
karaokés, vidéos paroles, Blind Tests Shorts, « Retour dans le passé », fiches
artistes et culture rap.

Interface 100 % française, mobile-first, pensée comme un **studio de régie**
dans le chrome clair de YouTube Studio.

---

## 1. Architecture

```
.
├── .github/workflows/pages.yml     # build + déploiement GitHub Pages
├── supabase/migrations_additive.sql# évolutions SQL ADDITIVES (jamais exécutées seules)
├── tests/                          # tests unitaires des règles métier
├── index.html                    # point d'entrée visible à la racine
└── src/
    ├── app/            # AuthContext (session, phases), shell applicatif
    ├── components/     # ui.tsx (primitives), AppShell (rail, tabs, palette)
    ├── features/       # dashboard, projects, tasks, calendar, ideas,
    │                   # catalog, library, notes, system (recherche/corbeille/paramètres)
    ├── lib/            # types du schéma, seed, formatage + règles YouTube
    ├── services/       # SEUL accès Supabase : supabase, auth, storage, workspace
    ├── index.css       # jetons de thème Tailwind v4 (styles/ est ici : thème clair
    │                   #   et sombre, densité, typographie Inter / Barlow Condensed)
    └── vite-env.d.ts   # déclarations des imports d'images
```

**Stack** : React 19 · Vite (`base: './'`) · TypeScript strict · Tailwind CSS v4 ·
Framer Motion · lucide-react · React Router (`HashRouter`) · TanStack Query ·
Zod · JSZip · `@supabase/supabase-js`.

**Choix UI** — direction « YouTube Studio clair » :

| Rôle | Valeur |
| --- | --- |
| Fond principal | `#F9F9F9` |
| Surfaces | `#FFFFFF`, `#F2F4F7` |
| Filets | `#E5E7EB` |
| Texte | `#0F0F0F` / secondaire `#606060` |
| Accent studio | `#FF0033` (hover `#CC0000`) |
| Accents fonctionnels | turquoise `#0D9488`, ambre `#D97706` |

* **Inter** pour l'UI et les tableaux, **Barlow Condensed 700/800** uniquement
  pour les titres de module, les KPI et le compte à rebours.
* Rail gauche collant regroupé **Piloter / Créer / Catalogue** ; barre mobile
  5 onglets avec bouton central **+** (sheet de création rapide).
* Moment mémorable : la **bande d'échéance** « Prochaine publication » avec
  compte à rebours en chiffres tabulaires géants.
* Animations 150–250 ms, `prefers-reduced-motion` respecté, cibles tactiles
  ≥ 44 px, safe areas gérées.

### Données et intégrité

* **Zéro fausse confirmation** : le statut affiché vaut `Enregistré` uniquement
  après une réponse valide de Supabase ; sinon `Local`, `Envoi…` ou `Échec`.
* **Conflits optimistes** : `update ... .eq('id', id).eq('updated_at', prev)`,
  0 ligne → dialogue « Recharger / Écraser en conscience ».
* **Versioning** : état précédent écrit dans `content_versions` avant chaque
  mutation, 5 dernières versions restaurables.
* **Corbeille** : ligne source conservée + entrée `trash` ; restaurer supprime
  l'entrée, purger supprime ligne + `entity_tags` + `favorites` + `content_versions`.
* **Dates** sans heure en timestamptz : `AAAA-MM-JJT12:00:00Z`.
* **`entity_type` au pluriel**, priorités `low | normal | high | urgent`.
* **YouTube** : validation stricte de l'identifiant 11 caractères
  (`watch?v=`, `youtu.be`, `/shorts/`, `/embed/`, `/live/`), anti-doublon,
  oEmbed avec repli manuel, miniature `i.ytimg.com`, lecteur `youtube-nocookie.com`.
  **Aucun téléchargement, aucune extraction audio.**
* **Catalogue** : les 41 artistes fournis sont en lecture seule
  (`owner_id IS NULL`) et ne sont jamais réinsérés ; aucune biographie ni
  discographie n'est inventée (champs vides + statut « À vérifier »).

---

## 2. Configuration Supabase (à faire une fois)

Projet **dznuysfbyaxubhdtnoiw** · région **Irlande** · PostgreSQL 17 ·
bucket privé **rapsound-assets** (100 Mo/fichier, chemin `{userId}/…`).

### Auth → URL Configuration

| Champ | Valeur |
| --- | --- |
| Site URL | `https://<utilisateur>.github.io/<depot>/` |
| Redirect URLs | `https://<utilisateur>.github.io/<depot>/` **et** `https://<utilisateur>.github.io/<depot>/#/reset` |

Le lien « Mot de passe oublié » pointe vers `#/reset` (route de
réinitialisation du mot de passe). Pense aussi à ajouter l'URL du domaine de
prévisualisation si tu en utilises un.

### Auth → Providers

* **Email** activé.
* **Confirm email** : si l'inscription est désactivée sur le projet
  (`Signups not allowed`), l'écran de création de compte l'affiche en français
  et invite à se connecter avec un compte existant — jamais de bouton mort.

### RLS

Aucune modification : les politiques existantes (`owner_id = auth.uid()`,
`profiles.id = auth.uid()`, catalogue commun en lecture seule) sont conservées.
Les insertions envoyent toujours `owner_id` et `workspace_id`.

### Clés

Seule la clé **publishable** (`sb_publishable_…`) est présente dans le code.
Aucune clé `service_role`, aucun secret dans le dépôt.

---

## 3. Développement

```bash
npm install
npm run dev        # http://localhost:5173
npx tsc --noEmit   # type-check strict
npx vitest run     # tests unitaires
npm run build      # dist/index.html (fichier unique, base './')
```

## 4. Déploiement GitHub Pages

1. Pousse l'archive `rapsound-studio.zip` à la racine du dépôt (ou le code
   extrait) sur la branche `main`.
2. Le workflow `.github/workflows/pages.yml` s'exécute sur `push` et en
   `workflow_dispatch` :
   **avertit pour sauvegarder `data/`**, nettoie les anciens dossiers
   (`src/`, `api/`, `data/`, `tests/`, `index.html`), extrait le ZIP s'il est
   présent, supprime le ZIP, commit (`contents: write`), lance les tests +
   `npm run build`, puis déploie `dist/` (`pages: write`, `id-token: write`).
3. Dans **Settings → Pages**, choisis **GitHub Actions** comme source.

> ⚠️ **Avant chaque exécution : sauvegarde le dossier `data/`** (exports
> `data.json` / ZIP) hors du dépôt. Le nettoyage le supprime.

---

## 5. Bilan

### Implémenté

* Auth complète (inscription / connexion / oubli / réinitialisation) avec
  dégradation propre hors ligne et mode local explicitement étiqueté.
* Tableau de bord : bande échéance + compte à rebours vivant, KPI animés,
  widgets réordonnables/masquables, actions rapides, activité récente.
* Projets : Cartes / Kanban (glisser-déposer + sélecteur tactile) / Liste,
  6 presets, fiche à 6 onglets, sous-tâches, ressources, notes liées,
  historique 5 versions, résolution de conflit.
* Tâches : Aujourd'hui / Liste / Kanban / par projet, validation rapide et
  balayage tactile.
* Calendrier Jour / Semaine / Mois, types colorés, création et détail.
* Idées : capture rapide, filtres par type, éditeur, conversion en projet sans
  suppression de l'idée.
* Catalogue : 41 artistes en lecture seule, détection de doublons, fiche
  artiste, morceaux filtrables (artiste / année / statut / liens).
* Bibliothèque : upload multi-fichiers avec progression, dossiers et
  sous-dossiers, renommage / déplacement, suppression.
* Carnet : éditeur et autosave avec statut réel (`Modifié` / `Envoi` /
  `Enregistré` / `Échec`).
* Recherche globale + palette `Ctrl/Cmd+K`, Corbeille (restaurer / purger),
  Paramètres (profil, thème, densité, animations, export JSON & ZIP, import
  guidé avec aperçu fusion / remplacement / annulation, déconnexion).

### À vérifier de ton côté

* **URLs d'auth Supabase** (Site URL + Redirect URLs) une fois le site publié.
* **RLS réelles** : exécute une lecture/écriture en compte connecté pour
  confirmer que les politiques existantes couvrent les tables utilisées.
* **Bucket** `rapsound-assets` : confirmation de l'existence et des droits
  d'upload (100 Mo) — l'upload affiche l'erreur renvoyée si ce n'est pas le cas.
* **oEmbed YouTube** : appel réseau ; en cas d'indisponibilité, la saisie
  manuelle prend le relais (affiché explicitement).
* Les éventuelles évolutions SQL sont dans
  `supabase/migrations_additive.sql` : **à relire et exécuter à la main**.

### Tests

* **Exécutés dans cet environnement** : `npx tsc --noEmit` (passe) et
  `npm run build` (passe), plus les tests unitaires de `tests/` via Vitest.
* **Non exécutés ici** : tests manuels sur appareil tactile, tests
  d'authentification réels contre Supabase, test de déploiement Pages.
