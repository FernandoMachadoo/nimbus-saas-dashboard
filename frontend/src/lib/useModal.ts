import { useEffect, useRef, useState } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Layer {
  node: HTMLElement;
  close: () => void;
}

// Pilha de modais abertos: teclado e foco pertencem sempre ao de cima
const stack: Layer[] = [];
const top = (): Layer | undefined => stack[stack.length - 1];
export const hasOpenModal = () => stack.length > 0;

function handleKey(event: KeyboardEvent) {
  const layer = top();
  if (!layer) return;
  if (event.key === "Escape") {
    event.preventDefault();
    layer.close();
    return;
  }
  if (event.key !== "Tab") return;

  const items = Array.from(layer.node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((item) => item.getClientRects().length > 0);
  const first = items[0];
  const last = items[items.length - 1];
  const current = document.activeElement;
  if (!first) {
    event.preventDefault();
    layer.node.focus();
  } else if (!layer.node.contains(current) || current === layer.node) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && current === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && current === last) {
    event.preventDefault();
    first.focus();
  }
}

function keepFocusInside(event: FocusEvent) {
  const layer = top();
  if (layer && !layer.node.contains(event.target as Node)) layer.node.focus({ preventScroll: true });
}

function lockPage() {
  const root = document.documentElement;
  // Compensa a largura da barra de rolagem para o fundo não saltar
  document.body.style.paddingRight = `${window.innerWidth - root.clientWidth}px`;
  root.style.overflow = "hidden";
  document.addEventListener("keydown", handleKey);
  document.addEventListener("focusin", keepFocusInside);
}

function unlockPage() {
  document.documentElement.style.overflow = "";
  document.body.style.paddingRight = "";
  document.removeEventListener("keydown", handleKey);
  document.removeEventListener("focusin", keepFocusInside);
}

/**
 * Comportamento de diálogo modal: foco inicial (em `[data-autofocus]`), foco preso, Esc só no de cima,
 * rolagem travada e foco devolvido a quem abriu. Devolve a ref do contêiner, que precisa de `tabIndex={-1}`.
 */
export function useModal(open: boolean, onClose: () => void) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open || !node) return undefined;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const layer: Layer = { node, close: () => close.current() };
    if (stack.length === 0) lockPage();
    stack.push(layer);
    (node.querySelector<HTMLElement>("[data-autofocus]") ?? node).focus({ preventScroll: true });

    return () => {
      stack.splice(stack.indexOf(layer), 1);
      if (stack.length === 0) unlockPage();
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
      else (top()?.node ?? document.getElementById("conteudo"))?.focus({ preventScroll: true });
    };
  }, [open, node]);

  return setNode;
}
