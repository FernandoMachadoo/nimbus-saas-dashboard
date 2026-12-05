import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const PORT = 5175;

export default defineConfig(({ command, mode }) => {
  // Sem a URL da API o site publicado chamaria o localhost de quem visita: melhor quebrar o build
  if (command === "build" && !loadEnv(mode, ".", "VITE_").VITE_API_URL?.trim()) {
    throw new Error("VITE_API_URL é obrigatória no build de produção. Defina a URL pública da API (veja .env.example).");
  }

  return {
    plugins: [react()],
    server: { port: PORT, strictPort: true },
    preview: { port: PORT, strictPort: true },
  };
});
