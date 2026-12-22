import type { NextConfig } from "next";

// The phone apps carry the pages inside them, with no server. So the mobile build (npm run build:mobile)
// exports plain files to out/ and leaves out the server routes, which are named "*.web.ts".
const mobile = process.env.MOBILE_BUILD === "1";

const nextConfig: NextConfig = {
  output: mobile ? "export" : undefined,
  pageExtensions: mobile ? ["tsx", "ts"] : ["tsx", "ts", "web.ts"],
  cacheComponents: !mobile,
  partialPrefetching: !mobile,
  serverExternalPackages: ["@electric-sql/pglite"], // the test database: loads its own files, so do not bundle it
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
