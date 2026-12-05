import { enterDemo, expect, expectNoSeriousViolations, openCustomers, openFirstCustomer, test, useTheme } from "./helpers";
import type { Theme } from "./helpers";

// Sem animações, o axe mede as cores finais e não um quadro intermediário
test.use({ contextOptions: { reducedMotion: "reduce" } });

const THEMES: { theme: Theme; label: string }[] = [
  { theme: "light", label: "claro" },
  { theme: "dark", label: "escuro" },
];

for (const { theme, label } of THEMES) {
  test.describe(`acessibilidade no tema ${label}`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
    });

    test("telas públicas", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByText("Demonstração somente leitura, com cadastro fechado.")).toBeVisible();
      await expectNoSeriousViolations(page, `landing (${label})`);

      await page.goto("/login");
      await expect(page.getByText("Cadastro fechado nesta demonstração.", { exact: false })).toBeVisible();
      await expectNoSeriousViolations(page, `login (${label})`);

      await page.goto("/cadastro");
      await expect(page.getByRole("link", { name: "Ir para o login e usar a demonstração" })).toBeVisible();
      await expectNoSeriousViolations(page, `cadastro (${label})`);
    });

    test("login e cadastro no celular, com o brilho da marca", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      for (const path of ["/login", "/cadastro"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoSeriousViolations(page, `${path} em 375px (${label})`);
      }
    });

    test("área autenticada", async ({ page }) => {
      await enterDemo(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectNoSeriousViolations(page, `dashboard (${label})`);

      // O rótulo muda após o clique: sempre o primeiro botão ainda no modo gráfico
      const toggles = page.getByRole("button", { name: /^Ver tabela de / });
      await expect(toggles).toHaveCount(4);
      for (let remaining = 3; remaining >= 0; remaining--) {
        await toggles.first().click();
        await expect(toggles).toHaveCount(remaining);
      }
      for (const chart of ["Receita recorrente mensal", "Movimentação de receita", "Receita por plano", "Maiores contas"]) {
        await expect(page.getByRole("region", { name: `Tabela de ${chart}` }).getByRole("table")).toBeVisible();
      }
      await expectNoSeriousViolations(page, `dashboard com tabelas (${label})`);

      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoSeriousViolations(page, `paleta de comandos (${label})`);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();

      await openCustomers(page);
      await expectNoSeriousViolations(page, `clientes (${label})`);

      await openFirstCustomer(page);
      await expectNoSeriousViolations(page, `detalhe do cliente (${label})`);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();

      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Meu perfil" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Meu perfil" })).toBeVisible();
      await expectNoSeriousViolations(page, `perfil (${label})`);
    });
  });
}
