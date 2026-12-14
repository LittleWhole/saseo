/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config, { dev }) {
    // A restored production cache served stale Tailwind CSS with new markup.
    // Keep development caching and rebuild the production bundles from source.
    if (!dev) config.cache = false;
    return config;
  },
};

export default nextConfig;
