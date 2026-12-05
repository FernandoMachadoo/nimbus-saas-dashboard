import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { hasOpenModal } from "./useModal";

const focusLost = () => {
  const current = document.activeElement;
  return !current || current === document.body || !current.isConnected;
};

/**
 * Troca de tela que leva embora o elemento focado (paleta, demonstração, sair, link do conteúdo):
 * o foco vai para o título da nova tela, que assim é anunciada. Foco preservado não é tocado.
 */
export function useRouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return undefined;
    previous.current = pathname;

    const observer = new MutationObserver(() => settle());
    function stop() {
      observer.disconnect();
      document.removeEventListener("pointerdown", stop, true);
      document.removeEventListener("keydown", stop, true);
    }
    // O conteúdo carregado sob demanda pode ainda não ter montado: espera o título aparecer
    function settle() {
      const heading = document.querySelector<HTMLElement>("#conteudo h1");
      if (!heading) return;
      stop();
      if (!focusLost() || hasOpenModal()) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }

    observer.observe(document.body, { childList: true, subtree: true });
    // Quem já voltou a interagir não tem o foco puxado depois
    document.addEventListener("pointerdown", stop, true);
    document.addEventListener("keydown", stop, true);
    settle();
    return stop;
  }, [pathname]);
}
