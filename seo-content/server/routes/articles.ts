import { Router } from 'express';
import type { Storage } from '../lib/storage.js';
import { computeSeoScore } from '../lib/seo-scorer.js';
import { analyzeContent } from '../lib/content-analyzer.js';
import { validateFrontmatter } from '../lib/schema.js';
import { marked } from 'marked';

export function createArticlesRouter(storage: Storage) {
  const router = Router();

  // GET /api/cities
  router.get('/cities', async (_req, res) => {
    try {
      const cities = await storage.listCities();
      const result = await Promise.all(
        cities.map(async ({ slug, articleFiles }) => {
          let name = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          let country = '';
          if (articleFiles.length > 0) {
            try {
              const first = await storage.getArticle(slug, articleFiles[0]);
              name = first.frontmatter.city || name;
              country = first.frontmatter.country || '';
            } catch { /* use fallback name */ }
          }
          return { slug, name, country, articleCount: articleFiles.length };
        }),
      );
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/articles?city=dubai
  router.get('/articles', async (req, res) => {
    try {
      const citySlug = req.query.city as string;
      if (!citySlug) return res.status(400).json({ error: 'city query param required' });

      const files = await storage.listArticleFiles(citySlug);

      const articles = await Promise.all(
        files.map(async (file) => {
          const { frontmatter, body } = await storage.getArticle(citySlug, file);
          const seo = computeSeoScore(frontmatter, body);
          const stats = analyzeContent(body, frontmatter);
          const slug = file.replace(/\.md$/, '');

          return {
            slug,
            fileName: file,
            title: frontmatter.title || slug,
            category: frontmatter.category || '',
            seoScore: seo.score,
            wordCount: stats.wordCount,
            totalSections: stats.totalSections,
            keywordsCount: stats.keywordsCount,
            featured: frontmatter.featured || false,
            draft: frontmatter.draft || false,
            pubDate: frontmatter.pubDate,
          };
        }),
      );

      res.json(articles);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/articles/:city/:slug
  router.get('/articles/:city/:slug', async (req, res) => {
    try {
      const { city, slug } = req.params;
      const { frontmatter, body } = await storage.getArticle(city, `${slug}.md`);
      const seo = computeSeoScore(frontmatter, body);
      const stats = analyzeContent(body, frontmatter);
      const bodyHtml = marked(body);

      res.json({ slug, city, frontmatter, body, bodyHtml, seo, stats });
    } catch (err: any) {
      if (err.message?.includes('404') || err.code === 'ENOENT') {
        return res.status(404).json({ error: 'Article not found' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  // PUT /api/articles/:city/:slug
  router.put('/articles/:city/:slug', async (req, res) => {
    try {
      const { city, slug } = req.params;
      const { frontmatter, body } = req.body;

      if (!frontmatter || body === undefined) {
        return res.status(400).json({ error: 'frontmatter and body are required' });
      }

      const validation = validateFrontmatter(frontmatter);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid frontmatter', details: validation.error.issues });
      }

      const git = await storage.saveArticle(city, `${slug}.md`, frontmatter, body);

      const seo = computeSeoScore(frontmatter, body);
      const stats = analyzeContent(body, frontmatter);

      res.json({ success: true, seoScore: seo.score, seo, stats, git });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
