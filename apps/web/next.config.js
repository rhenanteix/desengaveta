/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite importar data/brands.json (fora de apps/web) no monorepo.
  experimental: { externalDir: true },
  reactStrictMode: true,
};

module.exports = nextConfig;
