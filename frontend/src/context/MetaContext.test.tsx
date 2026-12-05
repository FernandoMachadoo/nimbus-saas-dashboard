import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "../test/api";
import { meta } from "../test/fixtures";
import { MetaProvider, useMeta } from "./MetaContext";

function Probe() {
  const { demoMode, registrationOpen, checking } = useMeta();
  return <p data-testid="meta">{`demo=${demoMode} cadastro=${registrationOpen} verificando=${checking}`}</p>;
}

const text = () => screen.getByTestId("meta").textContent;
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const down = { status: 503, body: { detail: "fora" } };

const mount = () => {
  vi.useFakeTimers();
  return render(
    <MetaProvider>
      <Probe />
    </MetaProvider>,
  );
};

describe("MetaContext", () => {
  it("aplica o modo demo informado pela API", async () => {
    mockApi({ "GET /api/meta": { body: meta({ demo_mode: true, registration_open: false }) } });
    mount();
    expect(text()).toBe("demo=false cadastro=true verificando=true");
    await advance(1);
    expect(text()).toBe("demo=true cadastro=false verificando=false");
  });

  it("libera a interface na falha e repete após 3, 10 e 30 s, depois para", async () => {
    const server = mockApi({ "GET /api/meta": down });
    mount();
    await advance(1);
    expect(text()).toBe("demo=false cadastro=true verificando=false");
    let total = 1;
    for (const delay of [3000, 10000, 30000]) {
      await advance(delay - 100);
      expect(server.count("GET /api/meta")).toBe(total);
      await advance(101);
      expect(server.count("GET /api/meta")).toBe(++total);
    }
    await advance(120000);
    expect(server.count("GET /api/meta")).toBe(4);
  });

  it("consulta de novo ao voltar à janela e para depois de carregar", async () => {
    const server = mockApi({ "GET /api/meta": down });
    mount();
    await advance(1);
    server.routes["GET /api/meta"] = { body: meta({ demo_mode: true }) };
    fireEvent.focus(window);
    await advance(1);
    expect(text()).toContain("demo=true");
    fireEvent.focus(window);
    await advance(60000);
    expect(server.count("GET /api/meta")).toBe(2);
  });

  it("não duplica a consulta enquanto uma está pendente", async () => {
    const server = mockApi({ "GET /api/meta": () => new Promise(() => {}) });
    mount();
    await advance(1);
    fireEvent.focus(window);
    expect(server.count("GET /api/meta")).toBe(1);
  });

  it("ao desmontar cancela a consulta e as repetições", async () => {
    const server = mockApi({ "GET /api/meta": down });
    const view = mount();
    await advance(1);
    view.unmount();
    fireEvent.focus(window);
    await advance(60000);
    expect(server.count("GET /api/meta")).toBe(1);
    expect(server.calls[0].signal?.aborted).toBe(true);
  });
});
