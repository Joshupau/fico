const path = require('path')

// A Vercel preview built without the Supabase settings runs in demo mode on made-up data instead of
// crashing ("supabaseUrl is required"), so a branch can be tried from its preview link. Never on the
// live site: a production build (VERCEL_ENV=production) without the settings is left to fail loudly.
// Always set (on or off) so the bundler folds the check away and live builds carry no demo code.
process.env.NEXT_PUBLIC_DEMO_FALLBACK = 'off'
if (!process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.VERCEL_ENV !== 'production') {
  process.env.NEXT_PUBLIC_DEMO_FALLBACK = 'on'
  // Demo mode uses the Supabase code paths (answered from the on-device database).
  if (!process.env.NEXT_PUBLIC_BACKEND) process.env.NEXT_PUBLIC_BACKEND = 'supabase'
}

module.exports = {
  basePath: '',
  output: 'export',
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '**',
      },
    ],
    unoptimized: true,
  },
  productionBrowserSourceMaps: true,
  // PGlite (the on-device database) imports node:module for its Node build; the browser never uses it.
  webpack: (config, { webpack }) => {
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(/^node:module$/, path.resolve(__dirname, 'lib/local/empty-module.js'))
    )
    return config
  },
  transpilePackages: ['@ionic/react', '@ionic/core', '@stencil/core', 'ionicons'],
};
