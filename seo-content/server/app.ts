import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createStorage } from './lib/create-storage.js';
import { createArticlesRouter } from './routes/articles.js';
import { createExportRouter } from './routes/export.js';
import type { Storage } from './lib/storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let storagePromise: Promise<Storage> | null = null;

function getStorage(): Promise<Storage> {
  if (!storagePromise) {
    const localContentDir = path.resolve(__dirname, '../..', 'blog/src/content/blog');
    storagePromise = createStorage(localContentDir);
  }
  return storagePromise;
}

export async function createApp() {
  const app = express();
  const storage = await getStorage();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Auth middleware for deployed mode
  const adminToken = process.env.ADMIN_TOKEN;
  if (adminToken) {
    app.use('/api', (req, res, next) => {
      // Allow health check without auth
      if (req.path === '/health') return next();

      const auth = req.headers.authorization;
      if (!auth || auth !== `Bearer ${adminToken}`) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      next();
    });
  }

  // API routes
  app.use('/api', createArticlesRouter(storage));
  app.use('/api', createExportRouter(storage));

  // Health check
  app.get('/api/health', async (_req, res) => {
    try {
      const cities = await storage.listCities();
      let totalArticles = 0;
      for (const city of cities) {
        totalArticles += city.articleFiles.length;
      }
      res.json({
        status: 'connected',
        mode: process.env.GITHUB_TOKEN ? 'github' : 'filesystem',
        citiesCount: cities.length,
        articlesCount: totalArticles,
      });
    } catch (err: any) {
      res.status(500).json({ status: 'error', error: err.message });
    }
  });

  // In production, serve the built frontend
  if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
    const distDir = path.resolve(__dirname, '..', 'client', 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}
