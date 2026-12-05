import AxeBuilder from "@axe-core/playwright";
import { expect, test as base } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Qualquer exceção não tratada na página reprova o teste. */
export const test = base.extend<{ pageErrors: void }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      expect(errors, "erros de JavaScript na página").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export type Theme = "light" | "dark";

export async function useTheme(page: Page, theme: Theme) {
  await page.addInitScript((value) => localStorage.setItem("nimbus.theme", value), theme);
}

export async function waitForDashboard(page: Page) {
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: "Visão geral" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Atividade recente" })).toBeVisible();
}

export async function enterDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explorar a demonstração" }).first().click();
  await waitForDashboard(page);
}

export async function openCustomers(page: Page) {
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Clientes" }).click();
  await expect(page).toHaveURL(/\/app\/clientes$/);
  await expect(page.getByRole("heading", { level: 1, name: "Clientes" })).toBeVisible();
  await expect(page.getByText("321 contas", { exact: true })).toBeVisible();
}

/** Abre o primeiro cliente da lista e devolve o painel já carregado. */
export async function openFirstCustomer(page: Page) {
  const row = page.getByRole("region", { name: "Lista de clientes" }).getByRole("row").nth(1);
  const name = (await row.getByRole("button").innerText()).trim();
  await row.getByRole("button").click();
  const drawer = page.getByRole("dialog", { name: "Detalhes do cliente" });
  await expect(drawer.getByRole("heading", { name: "Histórico de assinaturas" })).toBeVisible();
  await expect(drawer.getByText(name, { exact: true })).toBeVisible();
  return drawer;
}

/** Percorre a página para disparar o que só aparece ao entrar na tela, e volta ao topo. */
export async function revealAll(page: Page) {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    for (let top = 0; top < document.body.scrollHeight; top += window.innerHeight / 2) {
      window.scrollTo({ top, behavior: "instant" });
      await frame();
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    await frame();
    await document.fonts.ready;
  });
}

export async function expectNoSeriousViolations(page: Page, screen: string) {
  await revealAll(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.map((node) => `${node.target.join(" ")} :: ${node.failureSummary}`),
    }));
  // soft: uma execução lista os problemas de todas as telas
  expect.soft(serious, `axe em ${screen}`).toEqual([]);
}
