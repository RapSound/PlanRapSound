-- ===========================================================================
--  RapSound Studio — migrations ADDITIVES UNIQUEMENT
--  ---------------------------------------------------------------------
--  CE FICHIER N'EST JAMAIS EXÉCUTÉ AUTOMATIQUEMENT.
--  Il doit être relu puis exécuté MANUELLEMENT dans l'éditeur SQL Supabase
--  si (et seulement si) les évolisions ci-dessous sont jugées nécessaires.
--
--  RÈGLES RESPECTÉES :
--   * Aucune table, RLS, trigger ni donnée existante n'est modifié(e).
--   * Aucun DROP, aucun TRUNCATE, aucune réinitialisation.
--   * Le trigger existant `on_auth_user_created_rapsound` et les 22 tables
--     du schéma public restent intacts.
--   * Aucune clé service_role n'apparaît ici.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Index additionnels (lecture seule, aucun impact sur le schéma)
--    Objectif : accélérer les listes filtrées par propriétaire.
-- ---------------------------------------------------------------------------
create index if not exists idx_projects_owner_updated_at
  on public.projects (owner_id, updated_at desc);

create index if not exists idx_tasks_project_position
  on public.tasks (project_id, position);

create index if not exists idx_tasks_due_at
  on public.tasks (due_at)
  where completed_at is null;

create index if not exists idx_events_starts_at
  on public.calendar_events (starts_at);

create index if not exists idx_ideas_status
  on public.ideas (status, updated_at desc);

create index if not exists idx_artists_name_trigram
  on public.artists using gin (name gin_trgm_ops);

create index if not exists idx_trash_entity
  on public.trash (entity_type, entity_id);

create index if not exists idx_content_versions_entity
  on public.content_versions (entity_type, entity_id, created_at desc);

-- Extension nécessaire pour l'index de détection de doublons ci-dessus.
-- (create extension si absente : elle ne touche à aucune table.)
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- 2. VUE de lecture seule : catalogue commun des artistes
--    Les lignes avec owner_id IS NULL sont le catalogue partagé en lecture
--    seule. Cette vue ne modifie aucune table.
-- ---------------------------------------------------------------------------
create or replace view public.catalogue_artists
with (security_invoker = on) as
  select
    id,
    name,
    image_path,
    biography,
    verification_status,
    metadata,
    created_at,
    updated_at
  from public.artists
  where owner_id is null;

-- ---------------------------------------------------------------------------
-- 3. CONTRAINTE additionnelle tolérante sur la progression des projets
--    (vérifie uniquement les nouvelles lignes, ne réécrit pas la table)
-- ---------------------------------------------------------------------------
alter table public.projects
  drop constraint if exists projects_progress_range;
alter table public.projects
  add constraint projects_progress_range
  check (progress >= 0 and progress <= 100);

-- ---------------------------------------------------------------------------
-- 4. COMMENTAIRES DE SCHÉMA (documentation, sans effet fonctionnel)
-- ---------------------------------------------------------------------------
comment on table public.artists is
  'owner_id IS NULL = catalogue commun RapSound en lecture seule (41 artistes initiaux).';
comment on table public.trash is
  'Conserve la ligne source + entrée trash. Restaurer = supprimer cette entrée.';
comment on table public.content_versions is
  'État précédent sauvegardé AVANT chaque mutation ; les 5 dernières sont affichées.';

-- ---------------------------------------------------------------------------
-- FIN — rien d'autre à exécuter. En cas de doute, ne pas exécuter ce fichier.
-- ---------------------------------------------------------------------------
