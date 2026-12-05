import { useSyncExternalStore } from "react";
import { hasSlowRequests, subscribeSlowRequests } from "../lib/slowRequests";

export default function ColdStartNotice() {
  const slow = useSyncExternalStore(subscribeSlowRequests, hasSlowRequests);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex justify-center px-4" role="status">
      {slow && (
        <p className="flex max-w-md items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink shadow-pop">
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-brand" aria-hidden="true" />
          Acordando o servidor… a primeira resposta pode levar até um minuto.
        </p>
      )}
    </div>
  );
}
