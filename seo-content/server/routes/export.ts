import { Router } from 'express';
import type { Storage } from '../lib/storage.js';
import { computeSeoScore } from '../lib/seo-scorer.js';
import { analyzeContent } from '../lib/content-analyzer.js';

export function createExportRouter(storage: Storage) {
  const router = Router();

  // GET /api/export/:city
  router.get('/export/:city', async (req, res) => {
    try {
      const { city } = req.params;
      const files = await storage.listArticleFiles(city);

      const articles = await Promise.all(
        files.map(async (file) => {
          const { frontmatter, body } = await storage.getArticle(city, file);
          const seo = computeSeoScore(frontmatter, body);
          const stats = analyzeContent(body, frontmatter);
          const slug = file.replace(/\.md$/, '');
          return { slug, fileName: file, frontmatter, seo, stats, body };
        }),
      );

      const exportData = {
        city,
        exportedAt: new Date().toISOString(),
        totalArticles: articles.length,
        articles,
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${city}-content-export.json"`);
      res.json(exportData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
