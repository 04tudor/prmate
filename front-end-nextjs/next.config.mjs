/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',

  async redirects() {
    return [
      { source: '/admin/audit', destination: '/audit-logs', permanent: false },
      { source: '/admin/prompt', destination: '/ai-prompts', permanent: false },
    ];
  },
};

export default nextConfig;