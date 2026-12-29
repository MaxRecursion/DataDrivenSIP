/** A path the site has no page for. Also what the prerender writes to 404.html. */
import { useEffect } from "react";
import { Message } from "../components/message";
import { setNotFoundHead } from "../lib/head";

export function NotFoundPage() {
  useEffect(setNotFoundHead, []);
  return (
    <Message title="Page not found" action={{ label: "Browse all funds", to: "/funds" }}>
      There is nothing at this address. Search for a fund above, or browse the full list.
    </Message>
  );
}
