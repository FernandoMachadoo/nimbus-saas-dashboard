import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const API_URL = "http://localhost:8001";
const WEB_URL = "http://localhost:5175";
// Fora de dist/: o build do e2e não substitui o build de quem está desenvolvendo
const BUILD_DIR = "node_modules/.e2e-dist";

const root = dirname(fileURLToPath(import.meta.url));

/** E2E_PYTHON tem prioridade; depois a venv do backend (Windows ou Linux); por fim o Python do PATH. */
function pythonPath(): string {
  if (process.env.E2E_PYTHON) return process.env.E2E_PYTHON;
  const windows = process.platform === "win32";
  const venv = resolve(root, "../backend/.venv", windows ? "Scripts/python.exe" : "bin/python");
  if (existsSync(venv)) return venv;
  return windows ? "python" : "python3";
}

export default defineConfig({
  testDir: "e2e",
  outputDir: join("e2e", ".results"),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 1 : 2,
  reporter: "list",
  use: {
    baseURL: WEB_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "e2e", testMatch: "**/*.spec.ts", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // Sobrescreve as imagens de docs/: só roda quando pedido (npm run e2e:capturas)
    { name: "capturas", testMatch: "**/*.capture.ts", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  // reuseExistingServer false: porta ocupada é erro, nunca se testa um servidor de outra origem
  webServer: [
    {
      command: `"${pythonPath()}" e2e/serve_api.py`,
      url: `${API_URL}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DEMO_MODE: "true",
        CORS_ORIGINS: WEB_URL,
        // Cada teste faz o próprio login a partir do mesmo IP
        LOGIN_RATE_LIMIT: "1000",
        JWT_SECRET: randomBytes(32).toString("hex"),
      },
    },
    {
      command: `npm run build -- --outDir ${BUILD_DIR} && npm run preview -- --outDir ${BUILD_DIR}`,
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { VITE_API_URL: API_URL },
    },
  ],
});
