import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { takeUnhandled } from "./api";

MotionGlobalConfig.skipAnimations = true;

// A partir do Node 25 o localStorage nativo (vazio sem --localstorage-file) encobre o do jsdom
const { jsdom } = globalThis as unknown as { jsdom: { window: Window } };
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: jsdom.window.localStorage });

// APIs de layout que o jsdom não implementa
class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ObserverStub);
  vi.stubGlobal("IntersectionObserver", ObserverStub);
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  // Chamada sem mock é erro do teste, mesmo que a tela a tenha tratado
  expect(takeUnhandled()).toEqual([]);
});
