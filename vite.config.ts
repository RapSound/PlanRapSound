import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Le chemin relatif permet au site de fonctionner à la racine de GitHub Pages
// comme dans un dépôt publié sous https://utilisateur.github.io/nom-du-depot/.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Le plugin single-file regroupe le JavaScript et le CSS dans dist/index.html.
    assetsInlineLimit: 10_000_000,
    cssCodeSplit: false,
  },
});
