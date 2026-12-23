import { motion } from "framer-motion";
import { MonitorPlay, Music, Mic2, FolderOpen, ArrowRight } from "lucide-react";
import { navigate } from "../../lib/router";

const TILES = [
  { label: "Vidéos", description: "Vos vidéos YouTube, lecteur intégré et liaisons projets.", icon: MonitorPlay, route: "/videos", color: "#FF4D5E" },
  { label: "Morceaux", description: "Bibliothèque musicale : titres, artistes, pochettes, liens.", icon: Music, route: "/morceaux", color: "#8b5cf6" },
  { label: "Artistes", description: "Catalogue commun et artistes personnels, fiches complètes.", icon: Mic2, route: "/artistes", color: "#10b981" },
  { label: "Bibliothèque", description: "Images, audio, vidéos et documents réutilisables.", icon: FolderOpen, route: "/bibliotheque", color: "#f59e0b" },
];

export function Catalogue() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display italic font-black uppercase text-4xl sm:text-5xl leading-none">Catalogue</h1>
        <p className="text-sm text-ink2 mt-1.5">Vidéos, morceaux, artistes et fichiers — la matière de vos contenus.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {TILES.map((t, i) => (
          <motion.button
            key={t.label}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => navigate(t.route)}
            className="group relative overflow-hidden rounded-3xl bg-surface border border-line p-6 text-left hover:border-line2 transition-colors min-h-[160px] flex flex-col"
          >
            <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full blur-3xl opacity-15 group-hover:opacity-30 transition-opacity" style={{ background: t.color }} />
            <span className="relative w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: `${t.color}1f`, color: t.color }}>
              <t.icon className="w-6 h-6" />
            </span>
            <span className="relative font-display italic font-black uppercase text-3xl leading-none">{t.label}</span>
            <span className="relative text-sm text-ink2 mt-2 flex-1">{t.description}</span>
            <span className="relative inline-flex items-center gap-1.5 text-sm font-semibold mt-4" style={{ color: t.color }}>
              Ouvrir <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
