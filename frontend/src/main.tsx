import { MotionConfig, MotionGlobalConfig } from "framer-motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import ColdStartNotice from "./components/ColdStartNotice";
import ErrorBoundary from "./components/ErrorBoundary";
import { AuthProvider } from "./context/AuthContext";
import { MetaProvider } from "./context/MetaContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import "./index.css";

// reducedMotion="user" só cobre transformações; isto também zera largura, altura, traços e laços
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const applyMotionPreference = () => {
  MotionGlobalConfig.skipAnimations = reducedMotion.matches;
};
applyMotionPreference();
reducedMotion.addEventListener("change", applyMotionPreference);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <MetaProvider>
                  <App />
                </MetaProvider>
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </BrowserRouter>
      </MotionConfig>
      <ColdStartNotice />
    </ErrorBoundary>
  </StrictMode>,
);
