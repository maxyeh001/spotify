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
  // from public/assets/blog/ — these rules must come before the catch-all,
  // or it would swallow them and serve the SPA instead.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: "/api/:path*" },
        { source: "/blog", destination: "/assets/blog/index.html" },
        { source: "/blog/:slug", destination: "/assets/blog/:slug.html" },
        { source: "/assets/:path*", destination: "/assets/:path*" },
        { source: "/", destination: "/index.html" },
        { source: "/:path*", destination: "/index.html" },
      ],
    };
  },
};

module.exports = nextConfig;
