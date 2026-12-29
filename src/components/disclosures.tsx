/**
 * The three sections under the answer (PLAN.md §6.5), collapsed below the wide dashboard.
 *
 * Radix Collapsible renders nothing at all for a closed section, which is the reason the charts
 * can live in here: uPlot and ApexCharts are not imported, parsed or run until a reader opens the
 * section that holds them. Open bodies then get `content-visibility: auto` so the browser can skip
 * laying out what has scrolled away.
 *
 * Nothing here animates. Radix ships height recipes for exactly this component and they are not
 * used: a height transition is neither transform nor opacity, and `scripts/check-rules.ts` fails
 * the build over it.
 *
 * Every sentence comes from `disclosure.ts` already written and already formatted.
 */
import { Suspense, lazy, type ReactNode } from "react";
import { Collapsible } from "radix-ui";
import type { FundArtifact } from "../../shared/artifacts";
import type { Answer } from "../lib/answer";
import type { DisclosureCopy } from "../lib/disclosure";
import ConfidenceGauge from "./charts/confidence-gauge";
import MattersBars from "./charts/matters-bars";
import { Chevron } from "./chevron";

/** Loaded when the section holding it is opened, never before. */
const SpreadChart = lazy(() => import("./spread-chart"));

/**
 * The ApexCharts column chart, lazier still: Apex is ~175 KB gzipped, so a page nobody opens
 * this section on never downloads it. Never import it statically.
 */
const StretchesLed = lazy(() => import("./charts/stretches-led"));

type SectionProps = {
  id: string;
  title: string;
  /** A state worth knowing before opening the section. */
  tag?: string | undefined;
  /** Held open, with no toggle: the wide dashboard, where every section is on screen at once. */
  open: boolean;
  children: ReactNode;
};

/** A ruled row in a reading column, and a card on the wide dashboard. */
function Section({ id, title, tag, open, children }: SectionProps) {
  return (
    <Collapsible.Root
      data-disclosure={id}
      className="border-t border-line 2xl:rounded-3xl 2xl:border-0 2xl:bg-raised 2xl:p-5"
      {...(open ? { open: true, onOpenChange: () => {} } : {})}
    >
      <Collapsible.Trigger
        disabled={open}
        className="group flex min-h-14 w-full items-center gap-3 text-left font-display text-xl text-ink outline-none disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold 2xl:min-h-0"
      >
        <span className="flex-1">{title}</span>
        {tag === undefined ? null : (
          <span data-tag="" className="font-sans text-sm text-mute-text">
            {tag}
          </span>
        )}
        {open ? null : <Chevron className="group-data-[state=open]:rotate-180" />}
      </Collapsible.Trigger>
      <Collapsible.Content>
        {/*
         * The padding is not decoration: a focus ring on the first control inside a section with
         * `content-visibility` set would otherwise be clipped by the containment box.
         */}
        <div
          className="px-0.5 pt-2 pb-6 2xl:pt-3 2xl:pb-0"
          style={open ? undefined : { contentVisibility: "auto", containIntrinsicSize: "auto 320px" }}
        >
          {children}
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

/** Beside its picture where there is width for both, and under it where there isn't. */
const PAIR = "grid gap-x-10 gap-y-5 md:grid-cols-2 2xl:grid-cols-1 2xl:gap-y-4";

function Paragraphs({ lines }: { lines: readonly string[] }) {
  return (
    <div className="space-y-2 text-sm text-mute-text">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

type SectionPartProps = {
  fund: FundArtifact;
  answer: Answer;
  copy: DisclosureCopy;
  /** True on the wide dashboard: shown open, with no toggle. */
  open: boolean;
};

export function CurveSection({ fund, answer, copy, open }: SectionPartProps) {
  return (
    <Section id="curve" title="XIRR by date" open={open}>
      <Suspense fallback={<div className="h-[14.5rem] 2xl:h-[9.5rem]" />}>
        <SpreadChart fund={fund} answer={answer.date} />
      </Suspense>
      <p className="mt-1 text-sm text-mute-text">{copy.chartCaption}</p>
    </Section>
  );
}

export function MattersSection({ fund, answer, copy, open }: SectionPartProps) {
  return (
    <Section id="matters" title="What a missed instalment costs" open={open}>
      <div className={PAIR}>
        <MattersBars fund={fund} answer={answer} />
        <Paragraphs lines={copy.matters} />
      </div>
    </Section>
  );
}

export function ConfidenceSection({ fund, answer, copy, open }: SectionPartProps) {
  return (
    <Section
      id="confidence"
      title="How confident is this?"
      tag={fund.confidence === "reduced" ? "Reduced" : undefined}
      open={open}
    >
      <div className={PAIR}>
        <div className="space-y-5 2xl:space-y-4">
          <ConfidenceGauge fund={fund} answer={answer} />
          <Paragraphs lines={copy.confidence} />
        </div>
        {/* Sized to the chart it stands in for, so nothing shifts when it lands. */}
        <Suspense fallback={<div className="h-[13.25rem] 2xl:h-[9.25rem]" />}>
          <StretchesLed fund={fund} answer={answer} />
        </Suspense>
      </div>
    </Section>
  );
}
