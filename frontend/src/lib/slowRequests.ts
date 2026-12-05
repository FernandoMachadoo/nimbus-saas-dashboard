// Conta as requisições que passaram do limite de espera (hospedagem gratuita hiberna e demora a acordar)
const SLOW_AFTER_MS = 4000;
const listeners = new Set<() => void>();
let slow = 0;

function change(delta: number) {
  slow += delta;
  listeners.forEach((listener) => listener());
}

export function trackRequest(): () => void {
  let counted = false;
  const timer = setTimeout(() => {
    counted = true;
    change(1);
  }, SLOW_AFTER_MS);

  return () => {
    clearTimeout(timer);
    if (counted) change(-1);
  };
}

export function subscribeSlowRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const hasSlowRequests = () => slow > 0;
