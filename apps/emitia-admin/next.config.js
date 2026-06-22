/** @type {import('next').NextConfig} */
const erpUrl = process.env.ERP_API_URL || 'http://localhost:3000';

const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${erpUrl}/api/:path*` }];
  },
};

module.exports = nextConfig;
