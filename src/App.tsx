import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./app/AuthContext";
import { AppShell, Logo } from "./components/AppShell";
import { CalendarView } from "./features/calendar/CalendarView";
import { CatalogView } from "./features/catalog/CatalogView";
import { Dashboard } from "./features/dashboard/Dashboard";
import { AuthScreen, ResetScreen } from "./features/auth/AuthScreen";
import { IdeasView } from "./features/ideas/IdeasView";
import { LibraryView } from "./features/library/LibraryView";
import { NotesView } from "./features/notes/NotesView";
import { ProjectDetail } from "./features/projects/ProjectDetail";
import { ProjectsView } from "./features/projects/ProjectsView";
import { SearchView, SettingsView, TrashView } from "./features/system/SystemViews";
import { TasksView } from "./features/tasks/TasksView";
import { useWorkspace } from "./services/workspace";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 0, refetchOnWindowFocus: false, staleTime: 60_000 } },
});

function useDocumentSettings() {
  const { state } = useWorkspace();
  const { theme, density, animations } = state.settings;
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.setAttribute("data-density", density);
    root.style.setProperty("--motion-scale", animations ? "1" : "0");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0f0f0f" : "#f9f9f9");
  }, [theme, density, animations]);
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas">
      <div className="flex flex-col items-center gap-4">
        <Logo size={40} />
        <div className="h-0.5 w-32 overflow-hidden rounded-full bg-line">
          <motion.div
            className="h-full w-1/3 bg-studio"
            animate={{ x: ["-100%", "300%"] }}
            transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
          />
        </div>
        <p className="text-[13px] text-ink2">Chargement de l'espace de production…</p>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <div className="display text-[61px] text-studio">404</div>
        <p className="mt-2 text-[14px] text-ink2">Cette page n'existe pas dans l'espace RapSound Studio.</p>
        <a href="#/" className="mt-4 inline-block text-[14px] font-semibold text-studio underline underline-offset-4">
          Revenir au tableau de bord
        </a>
      </div>
    </div>
  );
}

function Root() {
  const { phase, localMode } = useAuth();
  const location = useLocation();
  useDocumentSettings();

  if (phase === "loading") return <Splash />;

  const authed = phase === "authenticated" || localMode;

  if (!authed) {
    return location.pathname === "/reset" ? <ResetScreen /> : <AuthScreen />;
  }

  if (location.pathname === "/auth") return <Navigate to="/" replace />;

  return (
    <AnimatePresence mode="wait">
      {/* Opacité seule : un transform ici créerait un bloc de conteneur et
          casserait les éléments `position: fixed` (barre mobile, modales). */}
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="min-h-dvh"
      >
        <Routes location={location}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/projets" element={<ProjectsView />} />
            <Route path="/projets/:id" element={<ProjectDetail />} />
            <Route path="/taches" element={<TasksView />} />
            <Route path="/calendrier" element={<CalendarView />} />
            <Route path="/idees" key="idees" element={<IdeasView />} />
            <Route path="/catalogue" element={<CatalogView />} />
            <Route path="/bibliotheque" element={<LibraryView />} />
            <Route path="/carnet" element={<NotesView />} />
            <Route path="/recherche" element={<SearchView />} />
            <Route path="/corbeille" element={<TrashView />} />
            <Route path="/parametres" element={<SettingsView />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <HashRouter>
          <Root />
        </HashRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
