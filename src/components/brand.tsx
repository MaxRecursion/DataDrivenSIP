/**
 * The name and the mark, which together are the page's header.
 *
 * Tithi is the Indian word for a calendar date, which is the one question this site answers. The
 * mark is the month the planner reasons about, drawn as twenty-eight dots (SIP dates run 1 to 28)
 * with one of them lit: the date it names. It is drawn from the theme's own tokens, so it follows
 * the palette and the light/dark switch without a second set of colours to keep in step; the
 * static copies in `public/` (favicon, apple-touch-icon, social image) use Marigold light.
 *
 * It sits in the same row as the search field wherever there is room. The fund page is a one-screen
 * dashboard on large desktops with no vertical height to spare (e2e/wide.spec.ts), so a header
 * that added a line would be a layout regression on every fund.
 */
import { Link } from "react-router";

const COLUMNS = 7;
const ROWS = 4;
/** Which of the 28 is lit: the 19th, off-centre on purpose so the mark reads as a pick, not a pattern. */
const LIT = 18;

const DOTS = Array.from({ length: COLUMNS * ROWS }, (_, index) => ({
  index,
  x: 9 + (index % COLUMNS) * 5,
  y: 15.75 + Math.floor(index / COLUMNS) * 5.5,
}));

export function Brand() {
  return (
    <Link to="/" aria-label="Tithi, home" className="flex shrink-0 items-center gap-2.5 text-ink no-underline">
      <svg viewBox="0 0 48 48" aria-hidden="true" className="size-8 shrink-0">
        <rect width="48" height="48" rx="11" fill="var(--ink)" />
        {DOTS.map(({ index, x, y }) =>
          index === LIT ? (
            <circle key={index} cx={x} cy={y} r="3.4" fill="var(--marigold)" />
          ) : (
            <circle key={index} cx={x} cy={y} r="1.35" fill="var(--surface)" opacity="0.55" />
          ),
        )}
      </svg>
      <span className="font-display text-2xl leading-none tracking-tight">Tithi</span>
    </Link>
  );
}
