/**
 * The one required input (spec §6.1): type a fund, get its page.
 *
 * index.json loads on the first keystroke, never on page load, and the highlighted fund's data is
 * prefetched so choosing it feels instant. The results lie over the page rather than in it, so
 * opening them moves nothing.
 *
 * Clicked (or arrowed into) while empty, it shows recently opened funds, then the funds whose
 * NAV rose most over the past month (trending.json). Not on focus: the home page autofocuses
 * this field, and a list that opened on arrival would cover the page before anyone asked.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { loadIndex, loadTrending, prefetchFund } from "../lib/data";
import { readRecents } from "../lib/memory";
import { searchFunds } from "../lib/search";
import { displayName, shortName } from "../lib/seo";
import { fundPath } from "../lib/url";
import { LIST_ID, SearchList, optionId, type SearchGroup, type SearchOption } from "./search-list";

const DEBOUNCE_MS = 120;

const RECENT_HEADING = "Recently opened";
const TRENDING_HEADING = "Biggest NAV gains over the past month";

type Listing = {
  /** What this was built for, so a slow answer is never taken for the current one. */
  query: string;
  groups: SearchGroup[];
  message: string | null;
};

type Row = { code: number; name: string; house: string; category?: string; monthPct?: number };

/**
 * A few schemes are published under a name another scheme shares, and the AMFI code is the only
 * thing that separates them. It is shown on those rows and only there.
 */
function optionsFrom(rows: readonly Row[]): SearchOption[] {
  const names = rows.map((row) => shortName(row.name));
  return rows.map((row, index) => ({
    code: row.code,
    name: displayName(row, names.indexOf(names[index]!) !== names.lastIndexOf(names[index]!)),
    detail: row.category || row.house,
    ...(row.monthPct === undefined ? {} : { change: row.monthPct }),
  }));
}

export function FundSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const [listing, setListing] = useState<Listing | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const options = listing?.groups.flatMap((group) => group.options) ?? [];
  const shown = open && listing !== null;

  /** Moves the highlight, and warms the fund the reader is most likely to choose. */
  const highlight = useCallback((code: number | null) => {
    setHighlighted(code);
    if (code !== null) prefetchFund(code);
  }, []);

  const show = useCallback(
    (next: Listing) => {
      // The reader has typed on, or cleared the field, while this was loading.
      if (input.current?.value !== next.query) return;
      setListing(next);
      highlight(next.groups[0]?.options[0]?.code ?? null);
    },
    [highlight],
  );

  const run = useCallback(
    async (value: string): Promise<SearchOption[]> => {
      const rows = await loadIndex();
      if (rows === null) {
        const message = "The fund list didn’t load. Check your connection and try again.";
        show({ query: value, groups: [], message });
        return [];
      }
      const found = optionsFrom(
        searchFunds(rows, value).map(([code, name, house, category]) => ({ code, name, house, category })),
      );
      show({
        query: value,
        groups: found.length > 0 ? [{ heading: null, options: found }] : [],
        message:
          found.length > 0
            ? null
            : `No fund matches “${value.trim()}”. Only Direct plans with the growth option are covered.`,
      });
      return found;
    },
    [show],
  );

  const choose = useCallback(
    (code: number) => {
      setOpen(false);
      setQuery("");
      setListing(null);
      navigate(fundPath(code));
    },
    [navigate],
  );

  const showEmpty = useCallback(async () => {
    const recents = optionsFrom(readRecents());
    const trending = optionsFrom((await loadTrending())?.funds ?? []);
    const seen = new Set(recents.map((option) => option.code));
    const groups = [
      { heading: RECENT_HEADING, options: recents },
      { heading: TRENDING_HEADING, options: trending.filter((option) => !seen.has(option.code)) },
    ].filter((group) => group.options.length > 0);
    if (groups.length === 0) return;
    show({ query: "", groups, message: null });
    setOpen(true);
  }, [show]);

  const onChange = (value: string) => {
    setQuery(value);
    clearTimeout(pending.current);
    if (value.trim().length === 0) {
      setOpen(false);
      setListing(null);
      return;
    }
    // Typing replaces the empty field's list at once, not after the debounce.
    if (listing === null || listing.query === "") {
      setListing({ query: value, groups: [], message: "Searching…" });
      setHighlighted(null);
    }
    setOpen(true);
    pending.current = setTimeout(() => void run(value), DEBOUNCE_MS);
  };

  const onKeyDown = async (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!shown) {
        if (listing !== null) setOpen(true);
        else if (query.trim().length === 0) void showEmpty();
        return;
      }
      if (options.length === 0) return;
      const from = options.findIndex((option) => option.code === highlighted);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = options[(from + step + options.length) % options.length]!;
      highlight(next.code);
      document.getElementById(optionId(next.code))?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (event.key !== "Enter") return;

    event.preventDefault();
    if (listing?.query === query && highlighted !== null) {
      if (shown) choose(highlighted);
      return;
    }
    // Enter flushes the debounce rather than waiting it out, so a fast typist isn't punished.
    if (query.trim().length === 0) return;
    clearTimeout(pending.current);
    const first = (await run(query))[0];
    if (first) choose(first.code);
  };

  // "/" jumps to the field, unless the reader is already typing somewhere.
  useEffect(() => {
    const onDocumentKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onDocumentKey);
    return () => document.removeEventListener("keydown", onDocumentKey);
  }, []);

  return (
    <div className="relative">
      <label className="sr-only" htmlFor="fund-search">
        Search for a fund
      </label>
      <input
        ref={input}
        id="fund-search"
        type="search"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="Search a fund"
        value={query}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => void onKeyDown(event)}
        onFocus={() => setOpen(query.trim().length > 0)}
        onBlur={() => setOpen(false)}
        onClick={() => {
          if (query.trim().length === 0) void showEmpty();
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={LIST_ID}
        aria-activedescendant={shown && highlighted !== null ? optionId(highlighted) : undefined}
        className="w-full rounded-xl border border-line bg-raised px-4 py-3 text-ink outline-none focus-visible:ring-2 focus-visible:ring-marigold 2xl:py-2"
      />

      {shown ? (
        <SearchList
          groups={listing.groups}
          message={listing.message}
          highlighted={highlighted}
          onHighlight={setHighlighted}
          onChoose={choose}
        />
      ) : null}
    </div>
  );
}
