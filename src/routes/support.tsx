/**
 * Where the footer's coffee button lands. Tips are not live yet: this page says so, and a visit here
 * is the interest signal (the server's request count for /support, no script on the page).
 * Nothing is collected and no payment is taken. Kept out of the index; it is not a page to find.
 */
import { useEffect } from "react";
import { Message } from "../components/message";
import { ROBOTS_NOINDEX, SITE_NAME } from "../lib/seo";

export function SupportPage() {
  useEffect(() => {
    document.title = `Tips — ${SITE_NAME}`;
    let robots = document.head.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.append(robots);
    }
    robots.setAttribute("content", ROBOTS_NOINDEX);
  }, []);

  return (
    <Message title="Tips aren’t open yet" action={{ label: "Back to Tithi", to: "/" }}>
      Thank you for wanting to chip in. Nothing was charged.
    </Message>
  );
}
