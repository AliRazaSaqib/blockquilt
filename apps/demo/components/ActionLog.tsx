"use client";

import type { BlockQuiltAction } from "blockquilt";

export interface LoggedAction extends BlockQuiltAction {
  at: number;
}

/**
 * Shows what the host app received. This is the whole point: the model can
 * only *name* actions; your code decides what they do.
 */
export function ActionLog({
  actions,
  className = "",
}: {
  actions: LoggedAction[];
  className?: string;
}) {
  return (
    <section
      aria-labelledby="action-log-title"
      className={`rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 ${className}`}
    >
      <h2 id="action-log-title" className="text-sm font-semibold">
        Host action log
      </h2>
      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        Button clicks and form submits arrive here as events. Nothing runs unless the host decides
        it should.
      </p>
      <ol
        role="log"
        aria-live="polite"
        className="mt-3 flex max-h-72 flex-col gap-2 overflow-y-auto text-xs"
      >
        {actions.length === 0 && (
          <li className="text-zinc-500 dark:text-zinc-400">No actions yet.</li>
        )}
        {actions.map((action) => (
          <li key={action.at} className="rounded-lg bg-zinc-100 p-2 font-mono dark:bg-zinc-800">
            <span className="font-semibold">{action.source}</span> → <span>{action.actionId}</span>
            {action.payload && Object.keys(action.payload).length > 0 && (
              <pre className="mt-1 whitespace-pre-wrap break-all text-zinc-600 dark:text-zinc-300">
                {JSON.stringify(action.payload, null, 1)}
              </pre>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
