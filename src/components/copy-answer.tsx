/** Copies the answer as one sentence, and says so either way. */
import { useEffect, useState } from "react";
import type { FundArtifact } from "../../shared/artifacts";
import type { Answer } from "../lib/answer";
import { shareCopy } from "../lib/compare";

const LABELS = { idle: "Copy answer", copied: "Copied", failed: "Couldn’t copy" } as const;

export function CopyAnswer({ fund, answer }: { fund: FundArtifact; answer: Answer }) {
  const [status, setStatus] = useState<keyof typeof LABELS>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareCopy(fund, answer));
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    // The width fits the longest label, so the button doesn't resize under the pointer.
    <button
      type="button"
      onClick={() => void onCopy()}
      className="min-h-11 w-32 rounded-xl border border-line text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold 2xl:min-h-9"
    >
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
