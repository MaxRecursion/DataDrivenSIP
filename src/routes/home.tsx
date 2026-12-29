/**
 * The landing page: the question and the search field (both in the shell), what to expect, and the
 * questions people ask about SIP dates.
 *
 * The questions come from `lib/faq.ts` and every answer is in the HTML, closed or open, because
 * the same list is described to search engines as FAQPage structured data and markup that
 * describes content a reader can't reach is against Google's guidelines.
 */
import { useEffect } from "react";
import { Link } from "react-router";
import { DetailsRow } from "../components/details-row";
import { peekIndex } from "../lib/data";
import { HOME_FAQ } from "../lib/faq";
import { setHead } from "../lib/head";
import { HOME_TITLE, homeDescription } from "../lib/seo";

export function Home() {
  useEffect(() => {
    // The index isn't fetched for the home page (spec §9), so the count is used only when the
    // search box has already loaded it; otherwise the description simply omits the number.
    setHead({ title: HOME_TITLE, description: homeDescription(peekIndex()?.length), path: "/" });
  }, []);

  return (
    <>
      <p className="text-mute-text">
        Search a mutual fund to see its best SIP date, and how much that date was worth. For most
        funds it barely matters.
      </p>
      <p className="mt-3">
        <Link to="/funds" className="underline decoration-mute underline-offset-4">
          Browse all funds
        </Link>
      </p>

      <h2 className="mt-12 text-2xl">Common questions</h2>
      <div className="mt-2">
        {HOME_FAQ.map((entry) => (
          <DetailsRow key={entry.question} level="h3" title={entry.question}>
            <p className="max-w-[65ch] text-mute-text">{entry.answer}</p>
          </DetailsRow>
        ))}
      </div>
    </>
  );
}
