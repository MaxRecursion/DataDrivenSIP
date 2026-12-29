/**
 * The calendar: a real month, shaded by how each date compares to the one the reader is on, with
 * the reader's own date above it.
 *
 * What is load-bearing here beyond how it looks:
 *
 * It is a real month, so it is clock-dependent, so it renders only after mount: prerendered, it
 * would bake the build machine's month into every page. Six week rows and three lines of
 * comparison are always reserved, so nothing below moves when either arrives (CLS 0). The sixth
 * row is usually empty, which is why the key sits above the grid and not under a gap.
 *
 * Dates 29–31 are shown and inert. SIP dates stop at 28 because February has no 29th in three
 * years out of four. Leaving them out would look like a bug.
 *
 * The shading is against today's date. Each direction is scaled to its own extreme, so the
 * deepest fills are the month's best and worst dates however close they are. That is only honest
 * because every cell prints its own XIRR and the key states the real range: a deep down fill is
 * 20.31% against 20.34%, not a loss.
 *
 * Every fill is a pre-painted overlay whose opacity carries the value, so the reveal has
 * something it is allowed to animate and no cell's colour is ever computed or swapped.
 *
 * The cells size themselves off the grid's own width (`cqi`), not the viewport, so the same
 * markup reads in a phone's full width and in one column of the wide dashboard.
 */
import { useMemo } from "react";
import type { FundArtifact } from "../../shared/artifacts";
import type { Answer } from "../lib/answer";
import { MAX_SIP_DATE, buildMonth, weekdayLabels } from "../lib/calendar";
import { compareDayCopy, todayCopy } from "../lib/compare";
import { formatPp, formatRupees, formatXirr, ordinal } from "../lib/format";
import { heatForMonth, type Heat } from "../lib/heat";
import { SCHEDULE, diagonalIndexAt } from "../lib/sequence";
import { ANSWER_SPRING, SPEC_SPRING } from "../lib/spring";
import type { Reveal } from "../lib/use-reveal";
import { cn } from "../lib/utils";
import { useToday } from "../lib/use-today";
import { Animated } from "./animated";
import { SipDaySelect } from "./sip-day-select";

/** Always drawn, so the calendar's height never depends on which month is showing. */
const WEEK_ROWS = 6;

/**
 * The strongest a cell paints. Ink holds 4.5:1 over the card up to about here on both ramps;
 * past it the text would have to flip to the page cream, and that does not reach 4.5:1 until
 * the fill is almost solid. Capping below that band means one text colour works on every cell.
 */
const MAX_FILL = 0.85;

type HeroGridProps = {
  fund: FundArtifact;
  answer: Answer;
  /** The date the reader is comparing, 1–28. Never changes the answer. */
  compared: number | null;
  onCompare: (day: number) => void;
  /** The reveal this grid is playing under, or null to render its final state. */
  reveal?: Reveal;
};

/** A pre-painted ring or fill. `on` picks its opacity and never whether it is rendered. */
function Layer({ on, className }: { on: boolean; className: string }) {
  return (
    <div className={cn("absolute inset-0 rounded-full", className, on ? "opacity-100" : "opacity-0")} />
  );
}

function Key({ swatch, children }: { swatch: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-3 shrink-0 rounded-full", swatch)} />
      {children}
    </span>
  );
}

type CellProps = {
  day: number;
  /** Where this cell sits in the month grid, which is what orders the wave. */
  row: number;
  column: number;
  sip: boolean;
  isAnswer: boolean;
  isBaseline: boolean;
  isSelected: boolean;
  value: number | undefined;
  corpus: number | undefined;
  heat: Heat | undefined;
  playing: boolean;
  cellsArrive: boolean;
  generation: number | null;
  onSelect: (day: number) => void;
};

function Cell({
  day,
  row,
  column,
  sip,
  isAnswer,
  isBaseline,
  isSelected,
  value,
  corpus,
  heat,
  playing,
  cellsArrive,
  generation,
  onSelect,
}: CellProps) {
  const arrival = {
    play: cellsArrive ? generation : null,
    from: { opacity: 0, transform: "scale(0.96)" },
    spring: SPEC_SPRING,
    delayMs: SCHEDULE.cells!.start + SCHEDULE.cells!.stagger * diagonalIndexAt(row, column),
  };

  // 29–31: real days of the month that can never be a SIP date. A bare number, so they read as
  // unavailable beside cells that all have an edge, a fill and a figure.
  if (!sip) {
    return (
      <div
        data-date={day}
        data-unavailable=""
        className="relative aspect-square"
        title="SIP dates run from the 1st to the 28th, so every month has one"
      >
        {/* Arrives on its own diagonal like every other cell. Left out of the sequence it was
            the only thing on screen at 0 ms, which read as the grid failing to load. */}
        <Animated className="absolute inset-0 flex items-center justify-center" {...arrival}>
          <span className="font-display text-[clamp(0.75rem,3.5cqi,1.1875rem)] leading-none text-mute-text">
            {day}
          </span>
        </Animated>
      </div>
    );
  }

  const fill = (heat?.intensity ?? 0) * MAX_FILL;
  const title =
    value === undefined || corpus === undefined
      ? undefined
      : `The ${ordinal(day)}: ${formatXirr(value)}% XIRR, ${formatRupees(corpus)}`;

  return (
    <div
      data-date={day}
      data-answer={isAnswer ? "" : undefined}
      data-baseline={isBaseline ? "" : undefined}
      data-compare={isSelected ? "" : undefined}
      data-direction={heat?.direction}
      title={title}
      onClick={() => onSelect(day)}
      className="relative aspect-square cursor-pointer"
    >
      <Animated className="absolute inset-0" {...arrival}>
        {/* D15 carried over: the card under an unshaded cell is close in value, so it needs a
            hairline of its own to hold the circle. */}
        <Layer on className="border border-line bg-raised" />

        {/*
         * The colour sweeps in after the cells have landed. One layer, its hue picked by
         * direction and its opacity carrying the distance, so opacity is all that ever animates.
         */}
        <Animated
          className={cn("absolute inset-0 rounded-full", heat?.direction === "down" ? "bg-down" : "bg-up")}
          play={playing ? generation : null}
          from={{ opacity: 0 }}
          to={{ opacity: fill }}
          spring={SPEC_SPRING}
          delayMs={SCHEDULE.fills!.start + SCHEDULE.fills!.stagger * diagonalIndexAt(row, column)}
          style={{ opacity: fill }}
        />

        {/* Today is marked without colour, because neutral here is the absence of a fill and
            would otherwise be indistinguishable from a date whose figure happens to match. */}
        <Layer on={isBaseline && !isAnswer} className="border-2 border-dashed border-mute" />
        <Layer on={isSelected && !isAnswer} className="border-2 border-ink" />

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <span className="font-display text-[clamp(0.75rem,3.5cqi,1.1875rem)] leading-none text-ink">
            {day}
          </span>
          {value === undefined ? null : (
            <span className="tabular text-[clamp(0.5625rem,2.4cqi,0.75rem)] leading-none font-semibold text-ink">
              {formatXirr(value)}
            </span>
          )}
        </div>
      </Animated>

      {/* The answer lands last, on its own spring, and sits outside the cell rather than inside
          it — a ring drawn on the edge would read as one more border among four. */}
      <Animated
        className="pointer-events-none absolute -inset-1 rounded-full border-[3px] border-ink"
        play={playing && isAnswer ? generation : null}
        from={{ opacity: 0, transform: "scale(0.8)" }}
        spring={ANSWER_SPRING}
        delayMs={SCHEDULE.answer!.start}
        style={{ opacity: isAnswer ? 1 : 0 }}
      />
    </div>
  );
}

export function HeroGrid({ fund, answer, compared, onCompare, reveal = null }: HeroGridProps) {
  const today = useToday();
  const baseline = today?.baseline ?? null;

  const generation = reveal?.generation ?? null;
  const cellsArrive = reveal?.mode === "first";
  const playing = reveal !== null;

  const rows = useMemo(() => new Map(fund.dates.map((row) => [row.d, row])), [fund]);
  // Recomputed only when the figures or the baseline move, which is once per fund per day.
  const heat = useMemo(
    () =>
      baseline === null
        ? null
        : heatForMonth(new Map(fund.dates.map((row) => [row.d, row.xirr])), baseline),
    [fund, baseline],
  );

  const month = today ? buildMonth(today.month) : null;
  const weeks = month?.weeks ?? [];
  // Always six rows, filled or not, so the height never moves (CLS 0).
  const padded = [...weeks, ...Array.from({ length: Math.max(0, WEEK_ROWS - weeks.length) }, () => [])];

  const picked = compared === null ? undefined : rows.get(compared);
  const against = today && today.day > MAX_SIP_DATE ? `the ${ordinal(MAX_SIP_DATE)}` : "today";

  return (
    <section>
      <div className="flex min-h-11 items-center justify-between gap-4 2xl:min-h-9">
        <h2 className="text-xl">{month?.label ?? "\u00a0"}</h2>
        <SipDaySelect value={compared} onChange={onCompare} />
      </div>

      {/* Three lines are reserved for the longest comparison, so picking a date moves nothing. */}
      <p aria-live="polite" data-compare-copy="" className="mt-2 min-h-[3.75rem] text-sm">
        {picked
          ? compareDayCopy(answer.result, picked)
          : today
            ? `${todayCopy(today.day, answer.result, rows.get(today.day))} Tap any date to compare it.`
            : null}
      </p>

      <div data-key="" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute-text">
        <Key swatch="bg-up">{`Higher than ${against}`}</Key>
        <Key swatch="bg-down">{`Lower than ${against}`}</Key>
        <span>XIRR in %, all within {formatPp(fund.spreadPp)}</span>
      </div>

      {/*
       * The grid says in colour what the text above and the answer card say in words, so it is
       * decorative. Nothing inside it is focusable, which is what lets it be aria-hidden without
       * hiding a control from a keyboard reader: the select above does what tapping a cell does.
       */}
      <div aria-hidden="true" data-hero-grid="" className="mt-3 [container-type:inline-size]">
        <div className="grid w-full grid-cols-7 gap-[clamp(0.25rem,1.6cqi,0.5625rem)]">
          {weekdayLabels().map((label) => (
            <span key={label} className="pb-0.5 text-center text-xs text-mute-text">
              {label}
            </span>
          ))}

          {padded.flatMap((week, row) =>
            Array.from({ length: 7 }, (_, column) => {
              const slot = week[column];
              const key = `${row}-${column}`;
              if (!slot || slot.day === null) return <div key={key} className="aspect-square" />;
              const result = rows.get(slot.day);
              return (
                <Cell
                  key={key}
                  day={slot.day}
                  row={row}
                  column={column}
                  sip={slot.sip}
                  isAnswer={answer.date === slot.day}
                  isBaseline={baseline === slot.day}
                  isSelected={compared === slot.day}
                  value={result?.xirr}
                  corpus={result?.corpus}
                  heat={heat?.get(slot.day)}
                  playing={playing}
                  cellsArrive={cellsArrive}
                  generation={generation}
                  onSelect={onCompare}
                />
              );
            }),
          )}
        </div>
      </div>
    </section>
  );
}
