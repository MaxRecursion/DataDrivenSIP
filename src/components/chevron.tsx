import { cn } from "../lib/utils";

/** The one disclosure arrow. Inline, because lucide-react was stripped (PLAN.md D18). */
export function Chevron({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("size-4 shrink-0 text-mute-text", className)}>
      <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
