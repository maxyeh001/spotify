/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true, // 👈 ADD THIS LINE

    remotePatterns: [
      // Supabase (keep if still used)
      {
        protocol: "https",
        hostname: "sgoagbkdlvjtieqnhnsv.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },

      // Cloudflare R2 public bucket
      {
        protocol: "https",
        hostname: "pub-689d7a8bcb6847b2b08626c9ae4f3c5f.r2.dev",
        pathname: "/**",
      },
    ],
  },

  // New Boyfriend ASMR site (Dec 8, 2026): serve the single-file static
  // site in public/index.html for every page route, so all old URLs keep
  // working (/artist/<slug-or-id>, /<artist>/<track>, /search, /trending,
  // /artists/popular, /songs/popular). API routes are left alone.
  // Blog (Dec 8, 2026): real static pages at /blog and /blog/<post>, served
  // from public/assets/blog/.
  // WHY afterFiles for the catch-all (fixed Dec 8, 2026): with these rules
  // in beforeFiles, the /:path* catch-all swallowed /blog AND /assets/blog/*
  // even though an /assets/:path* identity rewrite came first — Vercel
  // served the SPA for every blog URL. In afterFiles the filesystem is
  // checked FIRST, so real public files (/assets/blog/*.html, images, etc.)
  // are served directly and the catch-all only fires for paths with no
  // file. No identity rewrite is needed (or trusted) for static files.
  // The "/" rule stays in beforeFiles: the old app's root page is
  // pre-rendered, and a pre-rendered page is served before afterFiles
  // runs, so only beforeFiles can send "/" to the SPA. Same for the
  // old app's other pre-rendered routes — /search, /trending,
  // /artists/popular, /songs/popular all served the OLD app pages until
  // they were added here (found Dec 8, 2026 live check). Dynamic routes
  // (/artist/<slug>, /<artist>/<track>, /u/<slug>, /t/<id>) are NOT
  // pre-rendered, so the afterFiles catch-all handles them fine.
  // Track OG pages (Dec 8, 2026, mirrors GF's app/t/[id]/route.ts): the
  // SPA serves one generic title for every URL, so Reddit/Discord showed
  // "Boyfriend ASMR — Free Boyfriend ASMR Audio & Roleplays" for track
  // links. app/api/og-track/route.ts renders a real per-track SEO page
  // (title, og:title/description/image/audio, JSON-LD) from
  // public/assets/bf-og-catalog.json. /t/<uuid> goes there for everyone
  // (browsers get an instant JS redirect to the track's slug URL, like
  // GF). NOTE Dec 8, 2026 ~10:15 PM: a crawler-only rewrite for slug
  // track links (/:artist/:track + a user-agent `has` regex) was REMOVED
  // the same night it was added — after that push every /api route
  // returned 500 (including old routes like /api/trending that had
  // worked), so the `has` regex is the prime suspect. Do NOT re-add a
  // `has` user-agent rewrite without testing it on a preview deploy
  // first. Slug-link OG for crawlers is still unsolved; the /t/<uuid>
  // form works via the handler below.
  // Pre-rendered artist pages (Dec 9, 2026): real static pages live at
  // public/u/<slug>/index.html, so Google and link previews see the
  // artist instead of the generic SPA. They only win because /u/:slug
  // is in afterFiles (filesystem is checked first); the beforeFiles
  // catch-all would swallow them. /artist/:slug stays in beforeFiles
  // (old Reddit links still open the SPA directly).
  // Blog .html links (Dec 9, 2026): the blog list used to link
  // /blog/<slug>.html, and /blog/:slug -> /assets/blog/:slug.html made
  // that look for <slug>.html.html and serve the SPA. The extensionless
  // rule below makes /blog/<slug>.html work too, for old bookmarks.
  // CDN cache headers (Dec 10, 2026 bandwidth fix). The split catalog
  // JSON changes on every rebuild, so the edge caches it for 1 hour and
  // revalidates in the background. Portraits and banners are files that
  // are written once per artist and never change under the same name, so
  // they get immutable caching — if one is ever replaced, rename it.
  // #28 (Dec 13, 2026): duplicate URLs -> canonical. Internal files keep
  // their names; only the public duplicate paths redirect.
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/blog/index.html", destination: "/blog", permanent: true },
      { source: "/blog/:slug.html", destination: "/blog/:slug", permanent: true },
      { source: "/assets/blog/index.html", destination: "/blog", permanent: true },
      { source: "/assets/blog/:slug.html", destination: "/blog/:slug", permanent: true },
      { source: "/assets/about.html", destination: "/about", permanent: true },
      { source: "/assets/sitemap.html", destination: "/sitemap", permanent: true },
      { source: "/assets/stats.html", destination: "/stats", permanent: true },
      { source: "/assets/themes.html", destination: "/themes", permanent: true },
      // Dec 14, 2026: old /video/<slug> pages still get Google clicks but 404.
      // Send them home instead of a dead end.
      { source: "/video/:slug", destination: "/", permanent: true },
      { source: "/track/m4f-cuddling-after-a-nightmare", destination: "/t/4ac992e9-7496-4628-bda6-2fe7c224e530", permanent: true },
    ];
  },

  async headers() {
    return [
      {
        source: "/assets/bf-artists.json",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/assets/bf-search.json",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/assets/tracks/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/assets/portraits/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/assets/banners/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },

  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: "/api/:path*" },
        { source: "/blog", destination: "/assets/blog/index.html" },
        { source: "/about", destination: "/assets/about.html" },
        { source: "/sitemap", destination: "/assets/sitemap.html" },
        { source: "/stats", destination: "/assets/stats.html" },
        { source: "/themes", destination: "/assets/themes.html" },
        { source: "/blog/:slug.html", destination: "/assets/blog/:slug.html" },
        { source: "/blog/:slug", destination: "/assets/blog/:slug.html" },
        { source: "/", destination: "/index.html" },
        { source: "/search", destination: "/index.html" },
        { source: "/trending", destination: "/index.html" },
        { source: "/artists/popular", destination: "/index.html" },
        { source: "/songs/popular", destination: "/index.html" },
        { source: "/artist/:slug", destination: "/index.html" },
        { source: "/t/:id", destination: "/api/og-track?id=:id" },
      ],
      afterFiles: [
        { source: "/api/:path*", destination: "/api/:path*" },
        { source: "/u/:slug", destination: "/index.html" },
        { source: "/:path*", destination: "/index.html" },
      ],
    };
  },
};

module.exports = nextConfig;
