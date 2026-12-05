import { ArrowRight } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import { useAuth } from "../context/AuthContext";
import { useMeta } from "../context/MetaContext";
import { DEMO_CREDENTIALS } from "../lib/demo";

export default function Login() {
  const { login } = useAuth();
  const { registrationOpen } = useMeta();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(credentials: { email: string; password: string }) {
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      await login(credentials.email, credentials.password);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit({ email, password });
  }

  return (
    <AuthShell
      title="Que bom ter você de volta"
      subtitle="Entre para acompanhar a receita da sua operação."
      footer={
        registrationOpen ? (
          <>
            Ainda não tem conta?{" "}
            <Link to="/cadastro" className="font-medium text-brand-ink hover:underline">
              Criar conta
            </Link>
          </>
        ) : (
          "Cadastro fechado nesta demonstração. Use a conta de demonstração para explorar."
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-sm font-medium">
          E-mail
          <input
            className="input mt-1.5 font-normal"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium">
          Senha
          <input
            className="input mt-1.5 font-normal"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p className="text-sm text-bad" role="alert">
            {error}
          </p>
        )}
        {/* aria-disabled em vez de disabled: se o envio falhar, o foco continua no botão */}
        <button className="btn-primary w-full" aria-disabled={submitting}>
          {submitting ? "Entrando…" : "Entrar"}
        </button>
        <div className="flex items-center gap-3 text-xs text-ink-3">
          <span className="h-px flex-1 bg-line" />
          ou
          <span className="h-px flex-1 bg-line" />
        </div>
        <button type="button" className="btn-secondary group w-full" aria-disabled={submitting} onClick={() => submit(DEMO_CREDENTIALS)}>
          Usar conta de demonstração
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      </form>
    </AuthShell>
  );
}
