import type { NextConfig } from "next";

// Cache Components is off on purpose: almost every page depends on the signed-in
// member or on admin-editable settings and theme, so request-time rendering is
// the simpler and safer default here. Revisit for the public pages in Phase 4.
const nextConfig: NextConfig = {
  serverExternalPackages: ["firebase-admin"],
  // Agreement texts are read from disk at request time; ship them with every route.
  outputFileTracingIncludes: {
    "/**": ["./src/content/**/*"],
  },
};

export default nextConfig;
