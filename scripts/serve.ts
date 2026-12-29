/**
 * Serves `dist/` the way Vercel does, for the e2e suite, Lighthouse and `pnpm preview`.
 *
 * The rules are read from `vercel.json`, not restated: its headers, its rewrites and its
 * `cleanUrls`. What isn't in that file was measured on https://tithi.maxrecursion.dev on
 * 2026-12-29: the default Cache-Control, the 308s, and that an unknown path gets `404.html` with a
 * 404 and still takes any header rule it matches. `vite preview` gives none of this, because it
 * answers an unknown path with the home page and a 200.
 *
 * Every request reads the disk, so a rebuild needs no restart. `E2E_BASE_URL` runs the same specs
 * against a real deployment, which is what keeps this file honest.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

type Config = {
  rewrites?: Array<{ source: string; destination: string }>;
  headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as Config;

const { values } = parseArgs({ options: { port: { type: "string", default: "4173" } } });
const port = Number(values.port);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const COMPRESSED = new Set([".html", ".js", ".css", ".json", ".txt", ".xml", ".svg"]);

/** Enough of Vercel's `source` syntax for the patterns in this repo: `:name` and `(.*)`. */
function pattern(source: string): RegExp {
  return new RegExp(`^${source.replace(/\.(?!\*)/g, "\\.").replace(/:\w+/g, "[^/]+")}$`);
}
const headerRules = (config.headers ?? []).map((rule) => ({ match: pattern(rule.source), headers: rule.headers }));
const rewriteRules = (config.rewrites ?? []).map((rule) => ({ match: pattern(rule.source), to: rule.destination }));

type Found = { path: string; body: Buffer };

/** The file for a clean URL: itself, or the `.html` it stands for. */
async function find(pathname: string): Promise<Found | null> {
  const names = pathname === "/" ? ["index.html"] : [pathname, `${pathname}.html`];
  for (const name of names) {
    const path = join(dist, normalize(`/${name}`));
    // A directory, such as /f, rejects here and is a 404 on Vercel too.
    const body = await readFile(path).catch(() => null);
    if (body) return { path, body };
  }
  return null;
}

async function resolve(pathname: string): Promise<{ status: number; file: Found | null }> {
  const rewrite = rewriteRules.find((rule) => rule.match.test(pathname));
  // Files win over rewrites, as they do on Vercel.
  const file = (await find(pathname)) ?? (rewrite ? await find(rewrite.to) : null);
  return file ? { status: 200, file } : { status: 404, file: await find("/404") };
}

function compress(body: Buffer, accepted: string): { body: Buffer; encoding?: string } {
  if (body.length < 1024) return { body };
  if (/\bbr\b/.test(accepted)) {
    return { body: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }), encoding: "br" };
  }
  return /\bgzip\b/.test(accepted) ? { body: gzipSync(body), encoding: "gzip" } : { body };
}

const server = createServer((request, response) => {
  void (async () => {
    const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
    const pathname = decodeURIComponent(url.pathname);

    const clean = pathname.replace(/(?:\/index)?\.html$|\/+$/, "") || "/";
    if (clean !== pathname) {
      response.writeHead(308, { Location: clean + url.search }).end();
      return;
    }

    const { status, file } = await resolve(pathname);
    response.statusCode = status;
    response.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    for (const rule of headerRules) {
      if (rule.match.test(pathname)) for (const { key, value } of rule.headers) response.setHeader(key, value);
    }
    if (!file) {
      response.end("Nothing is built. Run `pnpm build` first.");
      return;
    }

    const extension = extname(file.path);
    response.setHeader("Content-Type", TYPES[extension] ?? "application/octet-stream");
    const sent = COMPRESSED.has(extension)
      ? compress(file.body, String(request.headers["accept-encoding"] ?? ""))
      : { body: file.body };
    if (sent.encoding) response.setHeader("Content-Encoding", sent.encoding);
    response.setHeader("Vary", "Accept-Encoding");
    response.setHeader("Content-Length", sent.body.length);
    response.end(request.method === "HEAD" ? undefined : sent.body);
  })().catch((error: unknown) => {
    // A malformed escape in the URL, which decodeURIComponent throws on.
    response.writeHead(400).end(error instanceof Error ? error.message : "Bad request");
  });
});

server.listen(port, "127.0.0.1", () => console.log(`Ready on http://127.0.0.1:${port}`));
