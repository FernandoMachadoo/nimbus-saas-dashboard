import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fullScreen?: boolean;
}

export default class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={`grid place-items-center px-5 text-center ${this.props.fullScreen ? "min-h-screen bg-bg" : "min-h-[50vh]"}`} role="alert">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Algo deu errado nesta tela</h1>
          <p className="mt-1.5 text-sm text-ink-2">Recarregue a página. Se o site acabou de ser atualizado, isso resolve.</p>
          <div className="mt-5 flex justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Recarregar
            </button>
            <a className="btn-secondary" href="/">
              Ir ao início
            </a>
          </div>
        </div>
      </div>
    );
  }
}
