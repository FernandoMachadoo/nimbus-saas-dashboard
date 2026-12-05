import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { enterDemo, expect, openCustomers, openFirstCustomer, revealAll, test, useTheme } from "./helpers";

// Sem animações as telas são capturadas no estado final
test.use({ contextOptions: { reducedMotion: "reduce" } });

async function capture(page: Page, name: string) {
  await revealAll(page);
  // Cursor fora do conteúdo: sem realce nem dica de gráfico na imagem
  await page.mouse.move(0, 0);
  await page.screenshot({ path: fileURLToPath(new URL(`../../docs/${name}.png`, import.meta.url)), animations: "disabled", caret: "hide" });
}

async function expectCharts(page: Page) {
  await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle path").first()).toBeVisible();
}

test("início", async ({ page }) => {
  await useTheme(page, "dark");
  await page.goto("/");
  await expect(page.getByText("Demonstração somente leitura, com cadastro fechado.")).toBeVisible();
  await capture(page, "inicio");
});

for (const { theme, file } of [
  { theme: "dark", file: "dashboard" },
  { theme: "light", file: "dashboard-claro" },
] as const) {
  test(file, async ({ page }) => {
    await useTheme(page, theme);
    await enterDemo(page);
    await expectCharts(page);
    await capture(page, file);
  });
}

test("clientes", async ({ page }) => {
  await useTheme(page, "light");
  await enterDemo(page);
  await openCustomers(page);
  await openFirstCustomer(page);
  await capture(page, "clientes");
});

test.describe("celular", () => {
  test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });

  test("mobile", async ({ page }) => {
    await useTheme(page, "dark");
    await enterDemo(page);
    await expect(page.locator(".recharts-area-curve").first()).toBeVisible();
    await capture(page, "mobile");
  });
});
