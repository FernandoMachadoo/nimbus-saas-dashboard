import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Aurora from "./landing/Aurora";
import ProductPreview from "./landing/ProductPreview";
import Logo from "./Logo";
import MotionToggle from "./ui/MotionToggle";

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export default function AuthShell({ title, subtitle, children, footer }: Props) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <motion.main
        id="conteudo"
        tabIndex={-1}
        className="relative flex items-start justify-center px-5 pb-10 pt-14 sm:items-center sm:pt-10"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="auth-glow pointer-events-none absolute inset-x-0 top-0 h-64 lg:hidden" aria-hidden="true" />
        <div className="relative w-full max-w-sm">
          <Link to="/" aria-label="Nimbus: voltar à página inicial">
            <Logo />
          </Link>
          <h1 className="mt-10 text-balance text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-2">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-6 text-sm text-ink-2">{footer}</p>
        </div>
      </motion.main>

      <div className="relative hidden items-center overflow-hidden bg-[#060a18] p-12 lg:flex">
        <Aurora grid={false} />
        <div className="relative w-full px-6">
          <ProductPreview />
        </div>
        <MotionToggle className="absolute bottom-4 right-4" />
      </div>
    </div>
  );
}
