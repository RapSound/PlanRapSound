import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppProviders, useApp } from "./app/providers";
import { ToastProvider, Btn, ErrorState, Empty } from "./components/ui";
import { EqMark, Waveform, Wordmark } from "./components/rack";
import { Shell } from "./app/Shell";
import { useRoute, navigate, type Resolved } from "./app/router";
import { AuthPage } from "./features/auth/AuthPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { ProjectsPage } from "./features/projects/ProjectsPage";
import { ProjectDetail } from "./features/projects/ProjectDetail";
import { TasksPage } from "./features/tasks/TasksPage";
import { IdeasPage } from "./features/ideas/IdeasPage";
import { NotesPage } from "./features/notes/NotesPage";
import { CalendarPage } from "./features/calendar/CalendarPage";
import { VideosPage } from "./features/videos/VideosPage";
import { SongsPage } from "./features/songs/SongsPage";
import { ArtistsPage, ArtistDetail } from "./features/artists/ArtistsPage";
import { LibraryPage } from "./features/library/LibraryPage";
import { SearchPage } from "./features/search/SearchPage";
import { TrashPage } from "./features/trash/TrashPage";
import { SettingsPage } from "./features/settings/SettingsPage";

export default function App() {
  return (
    <AppProviders>
      <ToastProvider>
        <Root />
      </ToastProvider>
    </AppProviders>
  );
}

function Boot() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-void px-6">
      <EqMark size={56} />
      <Wordmark className="text-3xl" />
      <Waveform bars={32} level={0.6} height={40} className="w-full max-w-xs" />
      <p className="scre">Connexion au studio…</p>
    </div>
  );
}

function Fatal({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-void px-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <EqMark size={30} animate={false} />
          <Wordmark className="text-xl" />
        </div>
        <div className="rack rounded-[6px]">
          <ErrorState message={message} onRetry={onRetry} />
        </div>
        <p className="mt-4 text-center text-xs text-screen">
          Vérifie le réseau, puis réessaie. Aucune donnée n'est perdue.
        </p>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Empty art="cassette" title="Piste introuvable" action={<Btn variant="signal" onClick={() => navigate("/")}>Retour au tableau de bord</Btn>}>
        Cette page n'existe pas ou a été renommée dans la navigation.
      </Empty>
    </div>
  );
}

function PageView({ route }: { route: Resolved }) {
  switch (route.key) {
    case "dashboard":
      return <DashboardPage />;
    case "projets":
      return <ProjectsPage />;
    case "projet":
      return <ProjectDetail id={route.id!} />;
    case "taches":
      return <TasksPage />;
    case "idees":
      return <IdeasPage />;
    case "carnet":
    case "note":
      return <NotesPage id={route.id} />;
    case "calendrier":
      return <CalendarPage />;
    case "videos":
      return <VideosPage />;
    case "morceaux":
      return <SongsPage />;
    case "artistes":
      return <ArtistsPage />;
    case "artiste":
      return <ArtistDetail id={route.id!} />;
    case "bibliotheque":
      return <LibraryPage />;
    case "recherche":
      return <SearchPage initial={route.query.q ?? ""} />;
    case "corbeille":
      return <TrashPage />;
    case "parametres":
      return <SettingsPage tab={route.query.tab} />;
    default:
      return <NotFound />;
  }
}

function Root() {
  const app = useApp();
  const route = useRoute();
  const recovery =
    typeof window !== "undefined" && /access_token|type=recovery/.test(window.location.hash);

  // Apparence : accent, densité, animations — pilotée depuis Paramètres.
  useEffect(() => {
    const s = (app.settings?.settings ?? {}) as Record<string, any>;
    if (s.accent) document.documentElement.style.setProperty("--color-signal", s.accent);
    else document.documentElement.style.removeProperty("--color-signal");
    document.body.dataset.density = s.density === "compact" ? "compact" : "normal";
    document.body.dataset.motion = s.reducedMotion ? "reduce" : "auto";
  }, [app.settings]);

  if (app.status === "loading") return <Boot />;
  if (recovery) return <AuthPage initial="reset" />;
  if (app.status === "anon") return <AuthPage />;
  if (app.status === "error")
    return <Fatal message={app.error || "Connexion à Supabase impossible."} onRetry={() => void app.refresh()} />;

  return (
    <Shell route={route}>
      <AnimatePresence mode="wait">
        <motion.div
          key={route.key + (route.id ?? "")}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
        >
          <PageView route={route} />
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}
