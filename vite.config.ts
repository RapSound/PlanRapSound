import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Le chemin relatif permet au site de fonctionner à la racine de GitHub Pages
// comme dans un dépôt publié sous https://utilisateur.github.io/nom-du-depot/.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Build Vite standard : JS/CSS séparés dans dist/assets.
    assetsInlineLimit: 4096,
  },
});
