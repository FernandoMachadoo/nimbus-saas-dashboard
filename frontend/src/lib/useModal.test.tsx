import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useModal } from "./useModal";

function Modal({ open, onClose, name, empty = false }: { open: boolean; onClose: () => void; name: string; empty?: boolean }) {
  const ref = useModal(open, onClose);
  if (!open) return null;
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-label={name}>
      {!empty && (
        <>
          <button type="button">{name} primeiro</button>
          <button type="button" data-autofocus>
            {name} foco
          </button>
          <button type="button">{name} último</button>
        </>
      )}
    </div>
  );
}

function Harness({ onCloseA = () => {}, empty = false }: { onCloseA?: () => void; empty?: boolean }) {
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  const [opener, setOpener] = useState(true);
  return (
    <main id="conteudo" tabIndex={-1}>
      {opener && (
        <button type="button" onClick={() => setA(true)}>
          abrir
        </button>
      )}
      <button type="button" onClick={() => setB(true)}>
        abrir B
      </button>
      <button type="button" onClick={() => setOpener(false)}>
        remover abridor
      </button>
      <button type="button" onClick={() => setA(false)}>
        fechar A
      </button>
      <Modal
        name="A"
        empty={empty}
        open={a}
        onClose={() => {
          onCloseA();
          setA(false);
        }}
      />
      <Modal name="B" open={b} onClose={() => setB(false)} />
    </main>
  );
}

const button = (name: string) => screen.getByRole("button", { name });

describe("useModal", () => {
  beforeEach(() => {
    // O jsdom não calcula layout: sem isto todo elemento pareceria invisível
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  });

  it("foca o alvo marcado, trava a rolagem e devolve o foco a quem abriu", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(button("abrir"));
    expect(button("A foco")).toHaveFocus();
    expect(document.documentElement.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button("abrir")).toHaveFocus();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("prende o Tab dentro do diálogo", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(button("abrir"));
    await user.tab();
    expect(button("A último")).toHaveFocus();
    await user.tab();
    expect(button("A primeiro")).toHaveFocus();
    await user.tab({ shift: true });
    expect(button("A último")).toHaveFocus();
    screen.getByRole("dialog").focus();
    await user.tab();
    expect(button("A primeiro")).toHaveFocus();
    screen.getByRole("dialog").focus();
    await user.tab({ shift: true });
    expect(button("A último")).toHaveFocus();
  });

  it("devolve ao contêiner o foco que tentar sair", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(button("abrir"));
    button("abrir B").focus();
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("sem itens focáveis o foco fica no contêiner", async () => {
    const user = userEvent.setup();
    render(<Harness empty />);
    await user.click(button("abrir"));
    expect(screen.getByRole("dialog")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("Esc fecha apenas o modal de cima e a rolagem só destrava no último", async () => {
    const onCloseA = vi.fn();
    const user = userEvent.setup();
    render(<Harness onCloseA={onCloseA} />);
    await user.click(button("abrir"));
    fireEvent.click(button("abrir B"));
    expect(button("B foco")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "B" })).not.toBeInTheDocument();
    expect(onCloseA).not.toHaveBeenCalled();
    expect(document.documentElement.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(onCloseA).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("se quem abriu sumiu, o foco vai para #conteudo", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(button("abrir"));
    fireEvent.click(button("remover abridor"));
    fireEvent.click(button("fechar A"));
    expect(screen.getByRole("main")).toHaveFocus();
  });
});
