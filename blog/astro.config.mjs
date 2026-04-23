import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

// BUILD_MODE=s3  → production S3 build with /blogs base path
// BUILD_MODE=preview (default) → Vercel preview, no base path
const isS3 = process.env.BUILD_MODE === 's3';

export default defineConfig({
  site: isS3
    ? 'https://www.raynatours.com'
    : 'https://rayna-travel-guide-blog-gaurav-vermas-projects-bd324268.vercel.app',
  ...(isS3 ? { base: '/blogs' } : {}),
  output: 'static',
  integrations: [
    react(),
    tailwind(),
    sitemap(),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
    rehypePlugins: [
      // SEO: each post page already has one H1 (the layout title from frontmatter).
      // Shift all headings inside markdown down by one level so the page has exactly
      // one H1. Preserves hierarchy: h1→h2, h2→h3, h3→h4, h4→h5, h5→h6.
      () => (tree) => {
        const walk = (node) => {
          if (node && node.type === 'element' && typeof node.tagName === 'string') {
            const m = /^h([1-5])$/.exec(node.tagName);
            if (m) node.tagName = `h${Number(m[1]) + 1}`;
          }
          if (node && Array.isArray(node.children)) node.children.forEach(walk);
        };
        walk(tree);
      },
    ],
  },
  vite: {
    ssr: {
      noExternal: ['fuse.js'],
    },
  },
});
