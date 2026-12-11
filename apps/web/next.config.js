/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permite importar data/brands.json (fora de apps/web) no monorepo.
  // instrumentationHook: restaura o estado do Postgres na subida.
  // serverComponentsExternalPackages: pg fora do bundle do servidor.
  experimental: {
    externalDir: true,
    instrumentationHook: true,
    serverComponentsExternalPackages: ["pg"],
  },
  reactStrictMode: true,
};

module.exports = nextConfig;
