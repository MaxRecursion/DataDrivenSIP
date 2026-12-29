/**
 * XIRR by date: every date's return as a bar, with the best date in marigold.
 *
 * The y-axis is zoomed to this fund's own range, which is the only way a tenth of a percentage
 * point is visible at all — and is also exactly how a chart lies. The caption underneath states
 * the real span, and `disclosure.ts` writes it; this file draws the shape and nothing else.
 *
 * Lazy by construction: uPlot is about 23 KB gzipped and nothing here is imported until a reader
 * opens the section, so a page that is never opened never pays for it.
 *
 * The canvas is aria-hidden — it restates numbers the section already gives in words — and the
 * same values are rendered beside it as a visually hidden list, which is both the text
 * equivalent for a screen reader and what the e2e suite reads to check the picture agrees with
 * the answer.
 */
import { useEffect, useRef } from "react";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import type { FundArtifact } from "../../shared/artifacts";
import { formatXirr, ordinal } from "../lib/format";
import { useThemeKey } from "../lib/use-theme";
import { useRootScale, useWide } from "../lib/use-wide";

/**
 * Reserved so opening the section doesn't shift what is under it (D13: CLS 0). At a 16px root;
 * scaled with it on a large screen (useRootScale).
 */
const BASE_HEIGHT = 208;
const WIDE_HEIGHT = 132;

type SpreadChartProps = {
  fund: FundArtifact;
  answer: number;
};

/**
 * The palette lives in one place; the canvas reads it rather than repeating the hex — which is
 * also what makes a theme switch free here: the same read against a different `data-theme`
 * returns the other theme's colours. The effect below is keyed on the theme so it happens.
 */
function palette(): { neutral: string; answer: string; axis: string } {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    neutral: read("--line", "#d6dbe4"),
    answer: read("--marigold", "#f2a71b"),
    axis: read("--mute-text", "#626b80"),
  };
}

export default function SpreadChart({ fund, answer }: SpreadChartProps) {
  const themeKey = useThemeKey();
  const scale = useRootScale();
  const wide = useWide();
  const HEIGHT = Math.round((wide ? WIDE_HEIGHT : BASE_HEIGHT) * scale);
  const axisFont = `${Math.round(12 * scale)}px Figtree, system-ui, sans-serif`;
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    const colours = palette();
    const dates = fund.dates.map((row) => row.d);
    const rate = (predicate: (d: number) => boolean) =>
      fund.dates.map((row) => (predicate(row.d) ? row.xirr : null));

    // Two series rather than one with per-bar fills: uPlot colours a series, so splitting the
    // best date out is how it gets its own colour without reaching for the
    // bars path builder's display facets, which are far easier to get subtly wrong.
    const data: uPlot.AlignedData = [
      dates,
      rate((d) => d !== answer),
      rate((d) => d === answer),
    ];

    const bars = uPlot.paths.bars?.({ size: [0.76, 24], gap: 1 });

    const series = (label: string, fill: string): uPlot.Series => ({
      label,
      ...(bars ? { paths: bars } : {}),
      points: { show: false },
      stroke: fill,
      fill,
      width: 0,
    });

    const options: uPlot.Options = {
      width: element.clientWidth || 320,
      height: HEIGHT,
      // The reader is given the numbers in words; hovering a 28-bar chart adds nothing and
      // costs a cursor-tracking listener on every frame.
      cursor: { show: false },
      legend: { show: false },
      scales: {
        // Half a bar of room at each end: left to the data's own range, uPlot centred the 1st and
        // the 28th on the plot's edges and clipped both to half their width.
        x: { time: false, range: [0.4, 28.6] },
        y: {
          // Zoomed to the data. Padded so the tallest bar isn't flush against the top edge and
          // the shortest still has a visible body.
          range: (_u, min, max) => {
            const pad = (max - min) * 0.18 || 0.01;
            return [min - pad, max + pad];
          },
        },
      },
      axes: [
        {
          stroke: colours.axis,
          grid: { show: false },
          ticks: { show: false },
          font: axisFont,
          // One line of labels. Left at uPlot's default 50px, the axis took half a short chart.
          size: Math.round(26 * scale),
          // Chosen here rather than filtered from uPlot's own splits: left to itself it picked
          // ticks that my filter then blanked, and the axis came out labelled "15" and nothing
          // else. A 28-bar chart whose bars can't be identified is a decoration.
          splits: () => [1, 7, 14, 21, 28],
          values: (_u, splits) => splits.map((value) => String(value)),
        },
        {
          stroke: colours.axis,
          grid: { stroke: colours.neutral, width: 1 },
          ticks: { show: false },
          font: axisFont,
          size: Math.round(52 * scale),
          // Enough decimals to tell two gridlines apart: on a fund whose dates span 0.007 pp, two
          // printed the axis as "6.79%" twice.
          values: (_u, splits, _axis, _space, step) =>
            splits.map((value) => `${value.toFixed(step < 0.01 ? 3 : 2)}%`),
        },
      ],
      series: [
        {},
        series("Other dates", colours.neutral),
        series("Best SIP date", colours.answer),
      ],
    };

    const chart = new uPlot(options, data, element);
    // Without this the chart keeps whatever width it had when the section was opened, which is
    // wrong the moment the phone is turned.
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width;
      if (width && width > 0) chart.setSize({ width, height: HEIGHT });
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
      chart.destroy();
    };
    // themeKey: a canvas keeps the colours it was drawn with, so a theme switch has to redraw it.
  }, [fund, answer, HEIGHT, axisFont, scale, themeKey]);

  return (
    <div data-spread-chart="">
      <div ref={host} aria-hidden="true" style={{ height: HEIGHT }} />

      {/* The text equivalent of the picture, and what the e2e suite reads. */}
      <ul className="sr-only">
        {fund.dates.map((row) => {
          return (
            <li
              key={row.d}
              data-bar-date={row.d}
              data-answer={row.d === answer ? "" : undefined}
            >
              {ordinal(row.d)}: {formatXirr(row.xirr)}%
              {row.d === answer ? ", best SIP date" : ""}
            </li>
          );
        })}
      </ul>

      {/* Colour is never the only cue (§6.5): the groups are named here in text as well. */}
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute-text">
        <span className="flex items-center gap-1.5">
          <span className="size-3 shrink-0 rounded-sm bg-marigold" />
          The {ordinal(answer)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 shrink-0 rounded-sm bg-line" />
          Other dates
        </span>
      </p>
    </div>
  );
}
