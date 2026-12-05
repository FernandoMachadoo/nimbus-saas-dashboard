import { useSyncExternalStore } from "react";

// Pausa das animações contínuas escolhida pelo visitante (vale enquanto a aba estiver aberta)
const listeners = new Set<() => void>();
let paused = false;

export function toggleMotionPause() {
  paused = !paused;
  document.documentElement.dataset.motion = paused ? "paused" : "running";
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useMotionPaused = () => useSyncExternalStore(subscribe, () => paused);
