// Track OG page: /api/og-track serves a real SEO page for ANY track, so
// Reddit / X / Discord show the track title for every shared link instead
// of the site's generic title. Mirrors GF's app/t/[id]/route.ts.
//
// Two entry points (see next.config.js rewrites):
//   /t/<track uuid>            -> /api/og-track?id=<uuid>   (everyone)
//   /<artist-slug>/<track-slug> -> /api/og-track?artist=<slug>&track=<slug>
//                                  (crawlers only, via a user-agent rule;
//                                  browsers get the SPA directly, so the
//                                  auto-redirect below only runs for the
//                                  /t/ form — redirecting a slug URL to
//                                  itself would loop).
//
// Data comes from public/assets/bf-og-catalog.json (built by
// build/make_og_catalog.py from bf_site_data.json). Loaded once per server
// instance and cached in memory, like GF's handler.
//
// The page is a real SEO page (crawlers read the meta) and an instant
// redirect for browsers on the /t/ form; the slug form has no auto-redirect
// and instead shows the audio player + an "Open in the full player" button.

import { promises as fs } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const SITE = 'https://www.boyfriendasmr.com';
const GA_ID = 'G-ZFG6FD4ZK4';

type OgTrack = {
  id: string;
  title: string;
  artist: string;
  aslug: string;
  slug: string;
  img: string;
  src: string;
  atotal: number;
  char: string;
};

type Catalog = {
  byId: Map<string, OgTrack>;
  bySlug: Map<string, OgTrack>;
};

let cache: Catalog | null = null;
let loading: Promise<Catalog> | null = null;

async function loadCatalog(): Promise<Catalog> {
  if (cache) return cache;
  if (loading) return loading;
  loading = (async (): Promise<Catalog> => {
    const raw = await fs.readFile(
      path.join(process.cwd(), 'public', 'assets', 'bf-og-catalog.json'),
      'utf8',
    );
    const parsed = JSON.parse(raw) as { tracks: OgTrack[] };
    const byId = new Map<string, OgTrack>();
    const bySlug = new Map<string, OgTrack>();
    for (const t of parsed.tracks) {
      byId.set(t.id, t);
      // 10 slug pairs collide (same title re-uploaded with different
      // punctuation, e.g. "Sleepy time" vs "Sleepy Time!"). Keep the FIRST,
      // matching the SPA's find-first slug routing.
      const key = `${t.aslug}/${t.slug}`;
      if (!bySlug.has(key)) bySlug.set(key, t);
    }
    cache = { byId, bySlug };
    return cache;
  })();
  return loading;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// The R2 file URLs carry literal spaces and brackets in their names; encode
// each path segment so og:image / og:audio hold a valid URL.
function encodeUrl(u: string): string {
  try {
    const parts = u.split('/');
    const head = parts.slice(0, 3).join('/');
    const tail = parts
      .slice(3)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `${head}/${tail}`;
  } catch {
    return u;
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function renderPage(track: OgTrack, redirect: boolean): string {
  const pageUrl = `${SITE}/${track.aslug}/${track.slug}`;
  const titleText = `${track.title} — ${track.artist} | Boyfriend ASMR`;
  const shortDesc = `Listen to \u201c${track.title}\u201d by ${track.artist} \u2014 boyfriend ASMR audio on Boyfriend ASMR. Free, no sign-up.`;
  const longDesc = `\u201c${track.title}\u201d is a boyfriend ASMR recording by ${track.artist}${track.char ? ` (${track.char})` : ''}. ${track.artist} has ${fmt(track.atotal)} tracks on Boyfriend ASMR. Open it in the full Boyfriend ASMR player to listen free \u2014 no sign-up.`;
  const imgAbs = track.img ? encodeUrl(track.img) : '';
  const audioSrc = track.src ? encodeUrl(track.src) : '';
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: track.artist,
            item: `${SITE}/u/${track.aslug}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: track.title,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'AudioObject',
        name: track.title,
        description: longDesc,
        // Dec 25, 2026: no media.soundgasm.net URL in schema.
        ...(audioSrc && !audioSrc.includes('media.soundgasm.net')
          ? { contentUrl: audioSrc }
          : {}),
        url: pageUrl,
        ...(imgAbs ? { image: imgAbs } : {}),
        inLanguage: 'en',
        isAccessibleForFree: true,
        byArtist: {
          '@type': 'Person',
          name: track.artist,
          url: `${SITE}/u/${track.aslug}`,
        },
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="dark" />
<meta name="description" content="${esc(shortDesc)}" />
<link rel="canonical" href="${pageUrl}" />
<meta property="og:title" content="${esc(titleText)}" />
<meta property="og:description" content="${esc(shortDesc)}" />
<meta property="og:type" content="music.song" />
<meta property="og:url" content="${pageUrl}" />
${imgAbs ? `<meta property="og:image" content="${esc(imgAbs)}" />\n` : ''}<meta property="og:site_name" content="Boyfriend ASMR" />
${audioSrc ? `<meta property="og:audio" content="${esc(audioSrc)}" />\n` : ''}<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(titleText)}" />
<meta name="twitter:description" content="${esc(shortDesc)}" />
${imgAbs ? `<meta name="twitter:image" content="${esc(imgAbs)}" />\n` : ''}<title>${esc(titleText)}</title>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%2302060f'/%3E%3Ctext x='32' y='44' font-size='36' text-anchor='middle' fill='%236ea8ff' font-family='serif'%3E%E5%BD%BC%3C/text%3E%3C/svg%3E" />
<style>
  :root{color-scheme:dark;--bg:#02060f;--panel:#050f1f;--card:#0a1a30;--ink:#e8eef7;--muted:#8fa3bd;--blue:#2f6fed;--blue-strong:#6ea8ff;--line:#1d3a5f;--shadow:0 10px 30px rgba(0,0,0,.5);--radius:14px}
  *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,sans-serif;line-height:1.5}
  .wrap{max-width:980px;margin:0 auto;padding:10px}
  .main{background:linear-gradient(180deg,#0a1a30 0,#050f1f 250px,#02060f 440px);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;box-shadow:var(--shadow);padding:26px 24px 34px}
  .crumbs{font-size:13px;font-weight:800;color:var(--muted)}.crumbs a{color:var(--muted);text-decoration:none}.crumbs a:hover{color:var(--blue-strong)}
  .head{display:flex;gap:22px;align-items:flex-end;margin-top:14px}.head img{width:160px;height:160px;border-radius:50%;object-fit:cover;background:#0a1e38}
  h1{font-size:clamp(28px,4.5vw,44px);margin:4px 0 8px;line-height:1.12}
  .kicker{font-size:13px;font-weight:900}.kicker span{color:var(--blue-strong);letter-spacing:.2em;margin-left:8px}
  .meta{color:var(--muted);font-weight:700;font-size:14px}
  .desc{max-width:700px;color:var(--ink);font-size:15.5px;line-height:1.7}
  h2{font-size:21px;margin:28px 0 6px}.note{color:var(--muted);font-size:14px}
  .cta{display:inline-block;background:var(--blue);color:#fff;font-weight:900;text-decoration:none;border-radius:999px;padding:12px 22px;margin-top:18px}
  audio{width:100%;max-width:560px;margin-top:12px}
  footer{color:var(--muted);font-size:13px;text-align:center;margin-top:36px}
  @media(max-width:560px){.head{flex-direction:column;align-items:flex-start}.main{padding:20px 16px 28px}}
</style>
${redirect ? `<script>window.location.replace(${JSON.stringify(pageUrl)});</script>\n` : ''}</head>
<body>
<div class="wrap"><div class="main">
<nav class="crumbs" aria-label="Breadcrumb"><a href="${SITE}/">Home</a> › <a href="${SITE}/u/${esc(track.aslug)}">${esc(track.artist)}</a> › <span>${esc(track.title)}</span></nav>
<header class="head">
${imgAbs ? `<img src="${esc(imgAbs)}" alt="Cover for ${esc(track.title)}" width="160" height="160">\n` : ''}<div><div class="kicker">Track <span>トラック</span></div><h1>${esc(track.title)}</h1>
<p class="meta">${esc(track.artist)}${track.char ? ` • ${esc(track.char)}` : ''} • ${fmt(track.atotal)} tracks</p></div>
</header>
<p class="desc">${esc(longDesc)}</p>
<h2>Listen</h2><audio controls preload="none" src="${esc(audioSrc)}"></audio><p class="note">${esc(track.title)} — ${esc(track.artist)}</p>
<a class="cta" href="${pageUrl}">▶ Open in the full player</a>
<p class="note">More from ${esc(track.artist)}: <a href="${SITE}/u/${esc(track.aslug)}">All ${fmt(track.atotal)} tracks by ${esc(track.artist)}</a> — plus <a href="/blog/boyfriend-asmr-for-sleep">boyfriend ASMR for sleep</a>.</p>
<p class="note">Opening this track in the full Boyfriend ASMR player… If it does not open, tap the button above.</p>
<footer>Deep blue petals, soft voices, and a boy who's happy you're home. Okaeri. ♡</footer>
</div></div>
</body>
</html>
`;
}

function renderGeneric(): string {
  const titleText = 'Boyfriend ASMR — Free Boyfriend ASMR Audio & Roleplays';
  const shortDesc =
    'Free boyfriend ASMR audio & roleplays — 117 artists, 11,028 tracks. No sign-up.';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="dark" />
<meta name="description" content="${esc(shortDesc)}" />
<link rel="canonical" href="${SITE}/" />
<meta property="og:title" content="${esc(titleText)}" />
<meta property="og:description" content="${esc(shortDesc)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${SITE}/" />
<meta property="og:site_name" content="Boyfriend ASMR" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${esc(titleText)}" />
<meta name="twitter:description" content="${esc(shortDesc)}" />
<title>${esc(titleText)}</title>
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>
</head>
<body><p><a href="${SITE}/">Boyfriend ASMR</a></p></body>
</html>
`;
}

export async function GET(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const id = params.get('id') || '';
  const artist = params.get('artist') || '';
  const track = params.get('track') || '';
  let cat: Catalog;
  try {
    cat = await loadCatalog();
  } catch {
    return new Response('Track not found', { status: 404 });
  }
  let found: OgTrack | undefined;
  let redirect = false;
  if (id) {
    found = cat.byId.get(id);
    redirect = true;
    if (!found) {
      return new Response('Track not found', { status: 404 });
    }
  } else if (artist && track) {
    found = cat.bySlug.get(`${artist}/${track}`);
    if (!found) {
      // A mistyped slug (or a non-track two-segment path a crawler hit)
      // falls back to the generic site page instead of a 404, so the
      // preview still shows the site title — same as the SPA gives today.
      return new Response(renderGeneric(), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }
  } else {
    return new Response('Track not found', { status: 404 });
  }
  return new Response(renderPage(found, redirect), {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
