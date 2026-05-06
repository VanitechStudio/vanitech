/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  allowedDevOrigins: [
    "192.168.1.20",
    "http://192.168.1.20:3000",
  ],
};

module.exports = nextConfig;
