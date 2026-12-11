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
  // Cabeçalhos de segurança (ver docs/security-checklist.md).
  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          ...(isProd
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

module.exports = nextConfig;
