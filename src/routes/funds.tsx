/**
 * The directory: every covered fund, by category, each one a real link.
 *
 * It is here because the 1001 fund pages had nothing pointing at them. The search box is the way a
 * person finds a fund and stays the way; this is the way a crawler does, and the way someone who
 * doesn't know a fund's exact name browses to one.
 *
 * Two things it deliberately isn't. It isn't ranked — categories and names are alphabetical, and
 * no figure appears beside a fund, because CLAUDE.md allows exactly one ranked list in this
 * project and it is not this one. And it isn't paginated: one page of a thousand links is a page
 * Google will crawl in a single visit, where twenty paginated pages bury the last of them.
 *
 * The rows are prerendered from the index the build already has, so the markup a crawler reads is
 * the finished list rather than a spinner. In the browser the same list is rebuilt from
 * `index.json` when a reader arrives here by client-side navigation. Each category opens in place;
 * the links inside a closed one are in the HTML all the same (components/details-row.tsx).
 *
 * Some categories differ only in a plural ("Equity Scheme - Mid Cap Fund" and "Equity Schemes -
 * Mid Cap Fund" are both published). They are listed as published: merging them is a decision
 * about the data, which belongs in the pipeline.
 */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import type { IndexRow } from "../../shared/artifacts";
import { DetailsRow } from "../components/details-row";
import { Message } from "../components/message";
import { buildDirectory, directoryCount } from "../lib/directory";
import { loadIndex, peekIndex } from "../lib/data";
import { setHead } from "../lib/head";
import { FUNDS_TITLE, fundsDescription } from "../lib/seo";
import { fundPath } from "../lib/url";

/** What the list is waiting on, when it isn't here yet. */
type Pending = "loading" | "failed";

export function FundsPage() {
  // Seeded by the prerender and by main.tsx, so the first render on both sides of hydration has
  // the whole list and produces identical markup.
  const [rows, setRows] = useState<IndexRow[] | Pending>(() => peekIndex() ?? "loading");
  const loading = rows === "loading";

  useEffect(() => {
    if (!loading) return;
    let live = true;
    void loadIndex().then((loaded) => {
      if (live) setRows(loaded ?? "failed");
    });
    return () => {
      live = false;
    };
  }, [loading]);

  const groups = typeof rows === "string" ? [] : buildDirectory(rows);
  const count = directoryCount(groups);

  useEffect(() => {
    // Not until the list is in: "every one of the 0 funds" is not a description worth writing.
    if (count === 0) return;
    setHead({ title: FUNDS_TITLE, description: fundsDescription(count), path: "/funds" });
  }, [count]);

  // A link to a category opens it. Native `<details>` only does that for something inside it.
  const { hash } = useLocation();
  useEffect(() => {
    if (count === 0 || hash.length < 2) return;
    document.getElementById(hash.slice(1))?.setAttribute("open", "");
  }, [hash, count]);

  if (rows === "failed") {
    return (
      <Message
        title="Couldn’t load the fund list"
        action={{ label: "Try again", onClick: () => setRows("loading") }}
      >
        Check your connection and try again.
      </Message>
    );
  }

  return (
    <section aria-busy={loading}>
      <h1 className="text-3xl">All funds</h1>
      <p className="mt-2 text-mute-text">
        {loading ? "Loading the fund list…" : `${count} funds, all Direct plans with the growth option.`}
      </p>

      <div className="mt-4">
        {groups.map((group) => (
          <DetailsRow
            key={group.slug}
            id={group.slug}
            level="h2"
            title={group.category}
            count={group.funds.length}
          >
            <ul className="gap-x-8 sm:columns-2">
              {group.funds.map((fund) => (
                <li key={fund.code} className="break-inside-avoid">
                  <Link
                    to={fundPath(fund.code)}
                    className="block py-1.5 text-sm underline decoration-line underline-offset-4 focus-visible:outline-2 focus-visible:outline-marigold"
                  >
                    {fund.label}
                  </Link>
                </li>
              ))}
            </ul>
          </DetailsRow>
        ))}
      </div>
    </section>
  );
}
