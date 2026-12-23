import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { WorkspaceProvider, useWorkspace } from "./hooks/useWorkspace";
import { useRoute } from "./lib/router";
import { Layout } from "./components/Layout";
import { Equalizer, LoadingBlock, ToastProvider } from "./components/ui";
import { AuthScreen } from "./features/auth/AuthScreen";
import { Dashboard } from "./features/dashboard/Dashboard";
import { Projects } from "./features/projects/Projects";
import { Tasks } from "./features/tasks/Tasks";
import { Ideas } from "./features/ideas/Ideas";
import { Calendar } from "./features/calendar/Calendar";
import { Videos } from "./features/videos/Videos";
import { Songs } from "./features/songs/Songs";
import { Artists } from "./features/artists/Artists";
import { Library } from "./features/library/Library";
import { Notes } from "./features/notes/Notes";
import { Search } from "./features/search/Search";
import { Trash } from "./features/trash/Trash";
import { Settings } from "./features/settings/Settings";
import { Catalogue } from "./features/catalogue/Catalogue";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

function Splash() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-5 bg-night">
      <div className="w-20 h-20 rounded-3xl bg-surface2 border border-line flex items-center justify-center">
        <Equalizer size={34} />
      </div>
      <p className="font-display italic font-black uppercase text-3xl">
        Rap<span className="text-accent">Sound</span> <span className="text-ink2 text-xl">Studio</span>
      </p>
      <LoadingBlock label="Connexion au studio…" />
    </div>
  );
}

function Shell() {
  const { user, loading, isRecovery } = useAuth();
  const route = useRoute();

  if (loading) return <Splash />;

  /* Écran de nouveau mot de passe (lien e-mail) ou non connecté */
  if (!user || isRecovery || route.path === "/nouveau-mot-de-passe") {
    return <AuthScreen />;
  }

  return (
    <WorkspaceProvider>
      <WorkspaceGate />
    </WorkspaceProvider>
  );
}

function WorkspaceGate() {
  const { loading, error, refresh } = useWorkspace();
  const route = useRoute();

  if (loading) return <Splash />;
  if (error) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center bg-night">
        <p className="font-display italic font-extrabold uppercase text-3xl">Connexion impossible</p>
        <p className="text-sm text-ink2 max-w-md">{error}</p>
        <button
          onClick={refresh}
          className="bg-accent text-night font-semibold rounded-xl px-5 py-3 min-h-[48px]"
        >
          Réessayer
        </button>
      </div>
    );
  }

  let page: React.ReactNode;
  switch (route.path) {
    case "/projets": page = <Projects />; break;
    case "/taches": page = <Tasks />; break;
    case "/idees": page = <Ideas />; break;
    case "/calendrier": page = <Calendar />; break;
    case "/videos": page = <Videos />; break;
    case "/morceaux": page = <Songs />; break;
    case "/artistes": page = <Artists />; break;
    case "/bibliotheque": page = <Library />; break;
    case "/carnet": page = <Notes />; break;
    case "/recherche": page = <Search />; break;
    case "/corbeille": page = <Trash />; break;
    case "/parametres": page = <Settings />; break;
    case "/catalogue": page = <Catalogue />; break;
    default: page = <Dashboard />; break;
  }

  return <Layout>{page}</Layout>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <Shell />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
