/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Disable double-rendering in dev (CPU spike fix)
  reactStrictMode: false,

  devIndicators: {
    appIsrStatus: false,
  },

  // Gzip compression for all responses
  compress: true,

  // Remove X-Powered-By header (minor security + perf)
  poweredByHeader: false,

  allowedDevOrigins: ['localhost', '127.0.0.1'],

  experimental: {
    // Tree-shake heavy packages — only import what's used
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      'date-fns',
    ],
    // Faster CSS processing
    optimizeCss: false, // requires critters — skip for now
  },

  // Next.js 16: Turbopack is default. Empty config silences the webpack/turbopack conflict warning.
  turbopack: {},

  // Webpack: better code splitting to reduce initial bundle
  webpack: (config, { isServer, dev }) => {
    if (!isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          ...config.optimization.splitChunks,
          chunks: 'all',
          cacheGroups: {
            recharts: {
              name: 'recharts',
              test: /[\\\/]node_modules[\\\/]recharts/,
              chunks: 'all',
              priority: 30,
            },
            lucide: {
              name: 'lucide',
              test: /[\\\/]node_modules[\\\/]lucide-react/,
              chunks: 'all',
              priority: 25,
            },
            vendor: {
              name: 'vendor',
              test: /[\\\/]node_modules[\\\/]/,
              chunks: 'all',
              priority: 10,
              reuseExistingChunk: true,
            },
          },
        },
      };
    }
    return config;
  },

  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    const headersList = [
      {
        // API routes: no cache, fast revalidation
        source: '/api/v1/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, max-age=0' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ];

    if (isProd) {
      headersList.push({
        // Add stale-while-revalidate to static assets for instant feel
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      });
    }

    return headersList;
  },

  async redirects() {
    return [
      {
        source: '/admin',
        destination: '/admin/dashboard',
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: '/',
        destination: '/index.html',
      },
      {
        source: '/signin',
        destination: '/signin.html',
      },
      {
        source: '/signup',
        destination: '/signup.html',
      },
      {
        source: '/pricing',
        destination: '/pricing.html',
      },
      {
        source: '/checkout',
        destination: '/checkout.html',
      },
      {
        source: '/forgot-password',
        destination: '/forgot-password.html',
      },
      {
        source: '/api/v1/:path*',
        destination: 'http://127.0.0.1:8080/api/v1/:path*',
      },
      {
        source: '/health',
        destination: 'http://127.0.0.1:8080/health',
      },
    ];
  },
};

module.exports = nextConfig;
