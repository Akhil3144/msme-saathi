/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverComponentsExternalPackages: ["tesseract.js", "@react-pdf/renderer", "@prisma/client", "@anthropic-ai/sdk"],
  },
};
