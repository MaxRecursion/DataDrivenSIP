# One-time setup: GitHub Actions and Vercel

Both parts are done. This is now a record of how the project is wired, plus the one piece of
tidying still outstanding: turning Cloudflare off.

## 1. GitHub Actions can push commits — done

The nightly data job commits refreshed NAV data back to `main` with the built-in
`GITHUB_TOKEN`, which needs write permission. Confirmed set under Settings → Actions →
General → Workflow permissions.

One thing to avoid: don't add a branch protection rule or ruleset on `main` that requires
pull requests. The nightly job pushes to `main` directly. If you ever want protection, tell
me first and I'll adjust the job.

## 2. Vercel — done

Vercel is the only host. It builds every push to `main` and serves it at
<https://tithi.maxrecursion.dev>, and builds every other branch as a preview.

`vercel.json` in the repo root is the whole configuration: the build command, clean URLs, the
cache and `X-Robots-Tag` headers, and one rewrite for `/support`. No server code runs. A path with
no file gets `404.html` with a real 404.

To serve the production build locally under the same rules:

```bash
pnpm build && pnpm preview
```

## 3. Cloudflare — removed from the repo, still to be turned off

The site ran on Cloudflare Workers until 2026-12-29. Nothing in the repo refers to it any more, but
the connection lives in the Cloudflare account, so only its owner can end it. Until then Cloudflare
still tries to build each push, and the last build stays up at its `workers.dev` address.

1. Go to <https://dash.cloudflare.com> and open **Workers & Pages**.
2. Delete **sip-date-planner** from its settings. That ends the builds and takes the copy down.
3. Delete **datadrivensip** too, if it is still there. It is an earlier attempt that never worked.
4. On GitHub, under Settings → Applications, remove **Cloudflare Workers and Pages** if no other
   project uses it.
