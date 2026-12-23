import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Search as SearchIcon, X } from "lucide-react";
import { Page, PageHeader } from "../../app/Shell";
import { useApp } from "../../app/providers";
import { Empty, ErrorState, Skeleton, cx } from "../../components/ui";
import { globalSearch, type SearchHit } from "../../services/domain";
import { ENTITY_LABELS, type Entity } from "../../services/core";
import { hrefFor } from "../../app/CommandPalette";
import { navigate } from "../../app/router";

const ORDER: Entity[] = ["projects", "tasks", "ideas", "notes", "events", "resources", "songs", "artists"];

export function SearchPage({ initial = "" }: { initial?: string }) {
  const app = useApp();
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const term = q.trim();
    const n = ++seq.current;
    if (term.length < 2) {
      setHits([]);
      setError(null);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const res = await globalSearch(app.ctx, term);
        if (n !== seq.current) return;
        setHits(res);
        setError(null);
      } catch (e) {
        if (n !== seq.current) return;
        setError((e as Error).message || "Recherche impossible.");
      } finally {
        if (n === seq.current) setBusy(false);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [q, app]);

  const groups = ORDER.map((entity) => ({
    entity,
    rows: hits.filter((h) => h.entity === entity),
  })).filter((g) => g.rows.length);

  const term = q.trim();

  return (
    <Page>
      <PageHeader eyebrow={`${hits.length} résultat(s) · tous modules`} title="Recherche">
        <p className="mt-1 text-sm text-screen">
          Titres, contenus, descriptions et tags — projets, tâches, idées, carnet, événements, vidéos, morceaux,
          artistes.
        </p>
      </PageHeader>

      <div className="relative mb-5">
        <SearchIcon size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-signal" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Blind test, 2015, SCH, paroles…"
          className="h-14 w-full rounded-[6px] border border-engrave bg-[#0b0e12] pr-12 pl-12 text-base text-chalk outline-none transition-colors placeholder:text-[#5c6673] focus:border-signal/70"
        />
        {q && (
          <button
            onClick={() => setQ("")}
            aria-label="Effacer"
            className="absolute top-1/2 right-3 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[4px] text-screen hover:text-chalk"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {busy && (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      )}

      {error && <ErrorState message={error} onRetry={() => setQ((s) => s + " ")} />}

      {!busy && !error && term.length < 2 && (
        <Empty art="wave" title="Cherche partout">
          Tape au moins deux caractères. La palette de commandes (Ctrl / Cmd + K) fait la même recherche depuis
          n'importe quel écran.
        </Empty>
      )}

      {!busy && !error && term.length >= 2 && groups.length === 0 && (
        <Empty art="cassette" title="Aucun résultat">
          Rien ne correspond à « {term} ». Essaie un autre mot, ou vérifie la corbeille.
        </Empty>
      )}

      <div className="flex flex-col gap-4">
        {groups.map((g, gi) => (
          <motion.section
            key={g.entity}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: gi * 0.04 }}
            className="rack rounded-[6px] p-4"
          >
            <header className="mb-3 flex items-center justify-between border-b border-engrave pb-2">
              <p className="scre">{ENTITY_LABELS[g.entity]}</p>
              <span className="tnum scre">{g.rows.length}</span>
            </header>
            <ul className="flex flex-col gap-1">
              {g.rows.map((h) => (
                <li key={`${h.entity}-${h.id}`}>
                  <button
                    onClick={() => navigate(hrefFor(h.entity, h.id))}
                    className="flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2.5 text-left transition-colors hover:bg-[#0e1218]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-chalk">
                        <Mark text={h.title} term={term} />
                      </span>
                      {h.sub && <span className="scre block truncate">{h.sub}</span>}
                    </span>
                    <span className="scre shrink-0">ouvrir</span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.section>
        ))}
      </div>
    </Page>
  );
}

function Mark({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className={cx("rounded-[2px] bg-signal/25 px-0.5 text-signal")}>{text.slice(idx, idx + term.length)}</mark>
      {text.slice(idx + term.length)}
    </>
  );
}
