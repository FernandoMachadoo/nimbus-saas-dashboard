import type { Page } from "@playwright/test";
import { enterDemo, expect, openCustomers, openFirstCustomer, test } from "./helpers";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

async function expectNoHorizontalScroll(page: Page, screen: string) {
  // Com isMobile, conteúdo largo demais amplia o viewport de layout: as duas medidas precisam caber
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(Math.max(...widths), `rolagem horizontal em ${screen}`).toBeLessThanOrEqual(375);
}

test("jornada principal em 375px sem rolagem horizontal", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoHorizontalScroll(page, "landing");

  await enterDemo(page);
  await expectNoHorizontalScroll(page, "dashboard");

  await openCustomers(page);
  await expectNoHorizontalScroll(page, "clientes");

  const drawer = await openFirstCustomer(page);
  await expectNoHorizontalScroll(page, "detalhe do cliente");
  await drawer.getByRole("button", { name: "Fechar" }).click();
  await expect(drawer).toBeHidden();

  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Meu perfil" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
  await expectNoHorizontalScroll(page, "perfil");

  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expectNoHorizontalScroll(page, "login");
});

test.describe("320px", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("o item focado pelo teclado não fica sob o cabeçalho nem sob a barra inferior", async ({ page }) => {
    await enterDemo(page);
    for (const screen of ["Visão geral", "Clientes"]) {
      if (screen === "Clientes") await openCustomers(page);
      for (let step = 0; step < 30; step++) {
        await page.keyboard.press("Tab");
        const covered = await page.evaluate(() => {
          const item = document.activeElement as HTMLElement;
          if (!item.closest("#conteudo") || item.id === "conteudo") return null;
          const box = item.getBoundingClientRect();
          const top = document.querySelector("header")!.getBoundingClientRect().bottom;
          const bottom = document.querySelector("body nav.fixed")!.getBoundingClientRect().top;
          // Regiões maiores que a área visível não cabem entre as barras
          if (box.height > bottom - top) return null;
          return box.bottom > bottom + 1 || box.top < top - 1 ? `${item.outerHTML.slice(0, 80)} ${box.top}-${box.bottom} (${top}-${bottom})` : null;
        });
        expect(covered, `foco encoberto em ${screen}`).toBeNull();
      }
      const widths = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(Math.max(...widths), `rolagem horizontal em ${screen}`).toBeLessThanOrEqual(320);
    }
  });

  test("em tela muito baixa as barras deixam de ser fixas", async ({ page }) => {
    await enterDemo(page);
    await page.setViewportSize({ width: 320, height: 256 });
    await expect(page.locator("body header").first()).toHaveCSS("position", "static");
    await expect(page.locator("body nav.md\\:hidden")).toHaveCSS("position", "static");
  });
});
