import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import { useAuth } from "../context/AuthContext";
import { useMeta } from "../context/MetaContext";

// O bcrypt considera no máximo 72 bytes; acentos e emojis ocupam mais de um
const PASSWORD_MAX_BYTES = 72;
const byteLength = (value: string) => new TextEncoder().encode(value).length;

export default function Register() {
  const { register } = useAuth();
  const { registrationOpen, checking } = useMeta();
  const [form, setForm] = useState({ name: "", company: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const passwordTooLong = byteLength(form.password) > PASSWORD_MAX_BYTES;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting || checking) return;
    setError("");
    if (passwordTooLong) {
      document.getElementById("password")?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await register({ ...form, company: form.company || undefined });
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  if (!registrationOpen) {
    return (
      <AuthShell
        title="Cadastro fechado"
        subtitle="Esta é uma demonstração somente leitura: novas contas não podem ser criadas."
        footer={
          <>
            Já tem conta?{" "}
            <Link to="/login" className="font-medium text-brand-ink hover:underline">
              Entrar
            </Link>
          </>
        }
      >
        <Link to="/login" className="btn-primary w-full">
          Ir para o login e usar a demonstração
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Crie sua conta"
      subtitle="Leva menos de um minuto."
      footer={
        <>
          Já tem conta?{" "}
          <Link to="/login" className="font-medium text-brand-ink hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-sm font-medium">
          Nome
          <input className="input mt-1.5 font-normal" required minLength={2} autoComplete="name" value={form.name} onChange={update("name")} />
        </label>
        <label className="block text-sm font-medium">
          Empresa <span className="font-normal text-ink-3">(opcional)</span>
          <input className="input mt-1.5 font-normal" autoComplete="organization" value={form.company} onChange={update("company")} />
        </label>
        <label className="block text-sm font-medium">
          E-mail
          <input
            className="input mt-1.5 font-normal"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={update("email")}
          />
        </label>
        <label className="block text-sm font-medium">
          Senha
          <input
            id="password"
            className="input mt-1.5 font-normal"
            type="password"
            aria-label="Senha"
            aria-invalid={passwordTooLong}
            aria-describedby={passwordTooLong ? "password-hint password-error" : "password-hint"}
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
          />
          <span id="password-hint" className="mt-1 block text-xs font-normal text-ink-3">
            Mínimo de 8 caracteres, máximo de 72 bytes.
          </span>
        </label>
        {passwordTooLong && (
          <p id="password-error" className="text-sm text-bad" role="alert">
            Senha longa demais: o limite é de 72 bytes (letras acentuadas e emojis contam mais de um).
          </p>
        )}
        {error && (
          <p className="text-sm text-bad" role="alert">
            {error}
          </p>
        )}
        <button className="btn-primary w-full" aria-disabled={submitting || checking}>
          {submitting ? "Criando…" : checking ? "Verificando disponibilidade…" : "Criar conta"}
        </button>
      </form>
    </AuthShell>
  );
}
