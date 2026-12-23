const path = require('path')

// Gamified preview branch: with no Supabase settings (a Vercel preview without them) the app runs in
// demo mode on made-up data, which needs the Supabase code paths, so the backend defaults to supabase.
if (!process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_BACKEND) process.env.NEXT_PUBLIC_BACKEND = 'supabase'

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
