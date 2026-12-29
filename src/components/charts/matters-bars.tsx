/**
 * "What a missed instalment costs", in one picture: what picking the best date was worth against
 * a typical date, beside what missing a single instalment has cost. Two bars on one
 * rupee scale, so the reader sees the size difference rather than being told about it.
 *
 * Both figures come from `mattersFigures`, the same calculation the sentences below print, so
 * the bar and the words cannot disagree. A best date that ended with less than a typical date
 * draws as a cost, never as a gain. Plain markup in rem, so it scales with the large-screen
 * root size and its labels can't collide.
 */
import type { FundArtifact } from "../../../shared/artifacts";
import type { Answer } from "../../lib/answer";
import { mattersFigures } from "../../lib/disclosure";
import { formatRupees, ordinal } from "../../lib/format";

type Props = { fund: FundArtifact; answer: Answer };

export default function MattersBars({ fund, answer }: Props) {
  const { edgeRupees, perInstalment } = mattersFigures(fund, answer);
  const day = ordinal(answer.date);
  const rows = [
    { label: `The ${day} instead of a typical date`, value: edgeRupees },
    { label: "One missed instalment", value: -perInstalment },
  ];
  const most = Math.max(...rows.map((row) => Math.abs(row.value)), 1);

  return (
    <div data-chart="matters" className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm">{row.label}</span>
            <span className="tabular shrink-0 font-display text-xl leading-none">
              {`${row.value < 0 ? "−" : "+"}${formatRupees(Math.abs(row.value))}`}
            </span>
          </div>
          <div className="mt-2 h-3 rounded-full bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]">
            {/* A sliver stays visible: a ₹6 edge still draws as a mark, not as nothing. */}
            <div
              className={`h-full rounded-full ${row.value >= 0 ? "bg-up" : "bg-down"}`}
              style={{ width: `${Math.max((Math.abs(row.value) / most) * 100, 1.5)}%` }}
            />
          </div>
        </div>
      ))}
      <p className="sr-only">
        {edgeRupees >= 0
          ? `Picking the ${day} over a typical date gained ${formatRupees(edgeRupees)}.`
          : `Picking the ${day} over a typical date ended ${formatRupees(-edgeRupees)} lower.`}{" "}
        Missing one instalment cost {formatRupees(perInstalment)}.
      </p>
    </div>
  );
}
