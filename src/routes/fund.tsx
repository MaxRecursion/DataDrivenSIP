/**
 * One fund: the SIP date with the highest full-history XIRR, and the sentences that say how
 * much choosing it is actually worth.
 *
 * Everything visible is derived during render from one input — the artifact the pipeline
 * published — and nothing is cached in between. The pick and its copy are pure functions of
 * that artifact, so there is no second copy of the answer to fall out of step with it, and the
 * same fund always answers the same way however the reader arrived.
 *
 * The prerender inlines this fund's own data, so the first render reads it synchronously — on
 * the build machine and again in the browser — and both produce the same markup. An effect would
 * not do: effects don't run during renderToString, which would leave the cold HTML empty and
 * hand hydration a mismatch. Funds reached from search fall back to the effect.
 */
import { useEffect, useState } from "react";
import { useNavigationType, useParams } from "react-router";
import type { FundArtifact } from "../../shared/artifacts";
import { ANSWER_HEADING_ID, AnswerBlock } from "../components/answer-block";
import { CopyAnswer } from "../components/copy-answer";
/**
 * Imported eagerly, against §6.5's "lazy chunk", on a measurement: the sections come to 1.79 kB
 * gzipped, not the ~7 kB the budget assumed. Lazy-loading them put a Suspense boundary into the
 * prerendered tree, so every build shipped a fallback and hydration answered with React #419.
 * Paying 1.79 kB buys that error away and puts the three headings in the cold HTML. The charts,
 * which are what actually justified a chunk, stay lazy inside.
 */
import { ConfidenceSection, CurveSection, MattersSection } from "../components/disclosures";
import { HeroGrid } from "../components/hero-grid";
import { Message } from "../components/message";
import { StickyAnswer } from "../components/sticky-answer";
import { pickAnswer } from "../lib/answer";
import { namedDayShiftCopy } from "../lib/compare";
import { answerCopy } from "../lib/copy";
import { loadFund, peekFund, peekIndex } from "../lib/data";
import { disclosureCopy } from "../lib/disclosure";
import { setHead, setNotFoundHead } from "../lib/head";
import { readSipDay, rememberFund, takeNamedDayShift, writeSipDay } from "../lib/memory";
import { reasonTiles } from "../lib/reasons";
import { fundDescription, fundTitle, sharedNames } from "../lib/seo";
import { fundPath } from "../lib/url";
import { useReveal } from "../lib/use-reveal";
import { useWide } from "../lib/use-wide";
import { usePublishNavDate } from "./layout";

type State =
  | { status: "loading" }
  | { status: "ready"; fund: FundArtifact }
  | { status: "not-covered" }
  | { status: "unavailable" };

/** Strict: parseInt is lenient enough that /f/119775x would load fund 119775. */
function codeOf(code: string | undefined): number | null {
  return /^\d+$/.test(code ?? "") ? Number(code) : null;
}

function initialState(code: string | undefined): State {
  const parsed = codeOf(code);
  if (parsed === null) return { status: "not-covered" };
  const seeded = peekFund(parsed);
  return seeded ? { status: "ready", fund: seeded } : { status: "loading" };
}

export function FundPage() {
  const { code } = useParams();
  const [state, setState] = useState<State>(() => initialState(code));

  // Choosing a fund from search reuses this component rather than remounting it, so reset
  // during render instead of showing the previous fund until the next one arrives.
  const [showing, setShowing] = useState(code);
  if (code !== showing) {
    setShowing(code);
    setState(initialState(code));
  }

  const loading = state.status === "loading";
  useEffect(() => {
    const parsed = codeOf(code);
    // Seeded funds are already the final answer; nothing to fetch.
    if (!loading || parsed === null) return;

    let current = true;
    void loadFund(parsed).then((result) => {
      if (!current) return;
      if (result.ok) setState({ status: "ready", fund: result.fund });
      else setState({ status: result.reason === "not-covered" ? "not-covered" : "unavailable" });
    });
    return () => {
      current = false;
    };
  }, [code, loading]);

  useEffect(() => {
    if (state.status === "not-covered") setNotFoundHead();
  }, [state.status]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const fund = state.fund;
    const answer = pickAnswer(fund);
    // Whether this name is one AMFI publishes for another scheme too. The index answers it when
    // it is loaded (the search box and the directory both load it). A direct load of a fund page
    // has no index, but it does have the prerendered title, which already made that call.
    //
    // One gap, accepted: a shared-name fund reached from the empty search box's recents, before
    // anything has loaded the index, reads the previous page's title and so leaves its code off
    // the tab. It can never add a code wrongly, crawlers always take the direct-load path, and
    // closing it would mean fetching the index on page load, which spec §9 rules out.
    const rows = peekIndex();
    const ambiguous = rows
      ? sharedNames(rows).has(fund.name)
      : document.title.includes(`(scheme ${fund.code})`);
    setHead({
      title: fundTitle(fund, answer, ambiguous),
      description: fundDescription(fund, answer, ambiguous),
      path: fundPath(fund.code),
    });
  }, [state]);

  /**
   * The footer prints this fund's own last NAV date rather than the site-wide one (PLAN.md D21).
   * The layout reads seeded funds itself, which covers every prerendered page on both sides of
   * hydration; this hands it the date for a fund fetched after a search, which it has no way to
   * see. Cleared on the way out, so the home page's footer goes back to the site-wide date.
   */
  const publishNavDate = usePublishNavDate();
  const fund = state.status === "ready" ? state.fund : null;
  useEffect(() => {
    if (!fund) return;
    publishNavDate({ code: fund.code, navTo: fund.navTo });
    return () => publishNavDate(null);
  }, [fund, publishNavDate]);

  /**
   * Focus moves to the answer heading after a selection (PLAN.md §6.6), and only then. The three
   * ways this page renders are exactly the router's three navigation types, so nothing else has
   * to be tracked: choosing a fund from the search PUSHes, and a cold load or a back button is
   * a POP. Focusing on a cold load would move a reader who had just started typing in the
   * search field.
   */
  const arrivedFromSearch = useNavigationType() === "PUSH";
  const answered = fund !== null;
  useEffect(() => {
    if (!answered || !arrivedFromSearch) return;
    document.getElementById(ANSWER_HEADING_ID)?.focus();
  }, [code, answered, arrivedFromSearch]);

  /**
   * The reveal plays on one event only: a fund chosen inside the app. A cold deep link, a back
   * button and a reader who asked for reduced motion all land on the final state with nothing
   * animating at all (D10c, §8.3). Called before the early returns below, since it is a hook.
   */
  const reveal = useReveal(code, state.status === "ready");

  /**
   * On a large screen every section is held open, so the four-column dashboard shows the whole
   * page without a scroll. Known only after mount; the columns themselves are CSS and are in
   * place from the first paint. Called here, before the early returns, because it is a hook.
   */
  const wide = useWide();
  const [compareDay, setCompareDay] = useState<number | null>(null);
  const [shiftFrom, setShiftFrom] = useState<number | null>(null);

  useEffect(() => {
    setCompareDay(readSipDay());
    setShiftFrom(null);
  }, [code]);

  useEffect(() => {
    if (state.status !== "ready") return;
    rememberFund({
      code: state.fund.code,
      name: state.fund.name,
      house: state.fund.house,
      category: state.fund.category,
    });
    setShiftFrom(takeNamedDayShift(state.fund.code, pickAnswer(state.fund).date));
  }, [state]);

  const pickCompareDay = (day: number) => {
    writeSipDay(day);
    setCompareDay(day);
  };

  if (state.status === "loading") {
    // The shapes that are coming, in the grid they are coming in, so nothing drops when a fund
    // chosen from search arrives (D13: CLS 0).
    return (
      <section aria-busy="true" className="fund-grid">
        <div className="h-[3.75rem] rounded-xl bg-raised [grid-area:name]" />
        <div className="h-[34rem] rounded-3xl bg-raised [grid-area:hero]" />
        <div className="h-[34rem] rounded-3xl bg-raised [grid-area:cal]" />
        {/* The shapes are decoration, so without this the page is silent for the whole fetch. */}
        <p className="sr-only">Loading this fund’s answer.</p>
      </section>
    );
  }

  if (state.status === "not-covered") {
    return (
      <Message title="This fund isn’t covered" action={{ label: "Browse all funds", to: "/funds" }}>
        Tithi covers Direct plans with the growth option that have at least 37 months of NAVs.
      </Message>
    );
  }

  if (state.status === "unavailable") {
    return (
      <Message
        title="Couldn’t load this fund"
        action={{ label: "Try again", onClick: () => setState({ status: "loading" }) }}
      >
        Check your connection and try again.
      </Message>
    );
  }

  /**
   * `pickAnswer` throws on an artifact with no dates, and that is left to throw: every artifact
   * carries all 28, the pipeline validates that before publishing, and the prerender renders every
   * fund page at build time, so it would fail the build first, which is where it should fail.
   */
  const answer = pickAnswer(state.fund);
  const copy = answerCopy(state.fund, answer);
  const sections = {
    fund: state.fund,
    answer,
    copy: disclosureCopy(state.fund, answer),
    open: wide,
  };

  // One DOM for every width; `.fund-grid` in index.css holds the arrangements as named areas.
  return (
    <section className="fund-grid">
      <div className="[grid-area:name]">
        <h1 className="text-2xl text-balance">{state.fund.name}</h1>
        <p className="mt-1 text-sm text-mute-text">
          {state.fund.house}, {state.fund.category}
        </p>
      </div>

      <div className="[grid-area:hero]">
        <AnswerBlock
          copy={copy}
          answerDate={answer.date}
          verdict={state.fund.verdict}
          reasons={reasonTiles(state.fund, answer, copy)}
          shift={shiftFrom === null ? null : namedDayShiftCopy(shiftFrom, answer.date)}
          reveal={reveal}
          action={<CopyAnswer fund={state.fund} answer={answer} />}
        />
      </div>

      <div className="[grid-area:cal]">
        <HeroGrid
          fund={state.fund}
          answer={answer}
          compared={compareDay}
          onCompare={pickCompareDay}
          reveal={reveal}
        />
      </div>

      {/* Ruled rows of one list, until the dashboard drops the wrapper and places each itself. */}
      <div className="[grid-area:more] 2xl:contents">
        <div className="2xl:flex 2xl:flex-col 2xl:gap-4 2xl:[grid-area:aside]">
          <CurveSection {...sections} />
          <MattersSection {...sections} />
        </div>
        <div className="2xl:[grid-area:confidence]">
          <ConfidenceSection {...sections} />
        </div>
      </div>

      <StickyAnswer date={answer.date} label={copy.label} />
    </section>
  );
}
