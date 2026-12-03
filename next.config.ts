import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  /* config options here */
  output: 'standalone',
  // async redirects() {
  //   return [
  //     {
  //       source: '/rog-xreal-r1',
  //       destination: 'https://us.shop.xreal.com/pages/rog-xreal-r1',
  //       permanent: true // true = 308，SEO 推荐
  //     }
  //   ];
  // },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'resource.xreal.com',
        pathname: '/www-xreal-com/images/**'
      }
    ]
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: [
        {
          loader: '@svgr/webpack',
          options: {
            svgo: false
          }
        }
      ]
    });

    return config;
  },
  turbopack: {
    rules: {
      '*.svg': {
        loaders: [
          {
            loader: '@svgr/webpack',
            options: {
              svgo: false
            }
          }
        ],
        as: '*.js'
      }
    }
  },
  transpilePackages: ['@douyinfe/semi-icons']
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
