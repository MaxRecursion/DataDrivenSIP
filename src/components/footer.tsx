import { Link } from "react-router";
import { formatNavDate } from "@/lib/format";
import { useTheme } from "@/lib/use-theme";
import { ThemeSelect } from "./theme-select";

const PRODUCT_HUNT_HREF =
  "https://www.producthunt.com/products/sip-date-planner?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-sip-date-planner";
/**
 * Product Hunt renders the badge on their side, so the theme is a parameter rather than
 * something CSS can reach: a light badge on a dark page is a white rectangle in the corner.
 * The prerendered page asks for the light one, and hydration swaps it if the reader is in dark.
 */
const productHuntSrc = (scheme: "light" | "dark") =>
  `https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1258474&theme=${scheme}&t=1790100713712`;

const LINK = "underline decoration-line underline-offset-2";

/** @param navAsOf Latest NAV date in the data, as YYYY-MM-DD. Absent until data exists. */
export function Footer({ navAsOf }: { navAsOf: string | undefined }) {
  const { resolved } = useTheme();

  return (
    <footer className="space-y-4 border-t border-line py-5 text-sm text-mute-text 2xl:space-y-1.5 2xl:py-2 2xl:text-xs">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {/*
         * The only link every page has to the directory, and the reason the fund pages are not
         * orphans: from here a crawler reaches the list of every fund, and from there each fund.
         */}
        <Link to="/funds" className={LINK}>
          All funds
        </Link>
        <span>
          Made by{" "}
          <a href="https://maxrecursion.dev" className={LINK}>
            Akshay Kulkarni
          </a>
        </span>
        <Link to="/support" className="rounded-xl border border-line px-3 py-1.5 font-medium text-ink 2xl:py-1">
          Buy me a coffee
        </Link>
        <a href={PRODUCT_HUNT_HREF} target="_blank" rel="noopener noreferrer">
          <img
            alt="Tithi on Product Hunt"
            width={130}
            height={28}
            decoding="async"
            loading="lazy"
            src={productHuntSrc(resolved)}
            className="block h-7 w-[8.125rem]"
          />
        </a>
        <div className="2xl:ml-auto">
          <ThemeSelect />
        </div>
      </div>
      <p className="text-pretty">
        {navAsOf ? `NAVs up to ${formatNavDate(navAsOf)}. ` : null}
        Educational tool. Not investment advice. Past performance does not indicate future results.
        Data from AMFI published NAVs via mfapi.in. Not a recommendation to buy, sell or hold any
        scheme. Not registered with SEBI. Not affiliated with AMFI, mfapi.in or any fund house.
      </p>
    </footer>
  );
}
