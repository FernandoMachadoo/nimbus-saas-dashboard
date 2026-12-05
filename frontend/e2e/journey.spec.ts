import { enterDemo, expect, openCustomers, openFirstCustomer, test } from "./helpers";

test("landing, demonstração, dashboard, clientes, detalhe e logout", async ({ page }) => {
  await test.step("landing", async () => {
    await page.goto("/");
    await expect(page).toHaveTitle("Nimbus · Receita recorrente em tempo real");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Saiba para onde a sua receita está indo.");
    await expect(page.getByText("Demonstração somente leitura, com cadastro fechado.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Criar conta" })).toHaveCount(0);
  });

  await test.step("entrar na demonstração", async () => {
    await enterDemo(page);
    // O botão acionado sumiu com a tela anterior: o foco vai ao título da nova
    await expect(page.getByRole("heading", { level: 1, name: "Visão geral" })).toBeFocused();
  });

  await test.step("filtrar o período do dashboard", async () => {
    const period = page.getByRole("radiogroup", { name: "Período dos indicadores" });
    const response = page.waitForResponse((res) => res.url().includes("/api/dashboard/summary?days=90") && res.ok());
    await period.getByRole("radio", { name: "90 dias" }).click();
    await response;
    await expect(period.getByRole("radio", { name: "90 dias" })).toBeChecked();
    await expect(page.getByText("vs. 90 dias anteriores").first()).toBeVisible();
  });

  await test.step("buscar clientes", async () => {
    await openCustomers(page);
    const search = page.getByRole("textbox", { name: "Buscar clientes" });
    await search.fill("zzzz-sem-resultado");
    await expect(page.getByText("Nenhum cliente encontrado", { exact: true })).toBeVisible();
    await search.fill("");
    await expect(page.getByText("321 contas", { exact: true })).toBeVisible();
  });

  await test.step("detalhe do cliente em somente leitura", async () => {
    const drawer = await openFirstCustomer(page);
    await expect(page).toHaveURL(/\/app\/clientes\?id=\d+$/);
    await expect(drawer.getByText("Demonstração somente leitura:")).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Excluir cliente" })).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL(/\/app\/clientes$/);
  });

  await test.step("sair", async () => {
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await page.goto("/app/clientes");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Usar conta de demonstração" })).toBeVisible();
  });
});
