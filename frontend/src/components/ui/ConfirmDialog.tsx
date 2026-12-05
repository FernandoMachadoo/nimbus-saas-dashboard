import { AnimatePresence, motion } from "framer-motion";
import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useModal } from "../../lib/useModal";

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ open, title, description, confirmLabel, onConfirm, onCancel }: Props) {
  const dialog = useModal(open, onCancel);
  const descriptionId = useId();
  // Durante a animação de saída o AnimatePresence mantém os botões antigos clicáveis
  const isOpen = useRef(open);
  isOpen.current = open;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          ref={dialog}
          tabIndex={-1}
          className="fixed inset-0 z-[60] grid place-items-center p-4 outline-none"
          role="alertdialog"
          aria-modal="true"
          aria-label={title}
          aria-describedby={descriptionId}
        >
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.div
            className="relative w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-pop"
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
          >
            <h2 className="break-words font-semibold tracking-tight">{title}</h2>
            <p id={descriptionId} className="mt-1.5 text-sm leading-relaxed text-ink-2">{description}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" data-autofocus className="btn-secondary" onClick={onCancel}>
                Cancelar
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-xl bg-bad px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 active:scale-[0.98] dark:text-[#1a0706]"
                onClick={() => isOpen.current && onConfirm()}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
