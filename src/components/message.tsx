/** A page with one thing to say and one thing to do about it: a missing fund, a failed load. */
import type { ReactNode } from "react";
import { Link } from "react-router";

const ACTION =
  "inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-4 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold";

export function Message({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: { label: string; to: string } | { label: string; onClick: () => void };
}) {
  return (
    <section className="max-w-[65ch]">
      <h1 className="text-3xl">{title}</h1>
      <p className="mt-3 text-mute-text">{children}</p>
      <p className="mt-6">
        {"to" in action ? (
          <Link to={action.to} className={ACTION}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={ACTION}>
            {action.label}
          </button>
        )}
      </p>
    </section>
  );
}
