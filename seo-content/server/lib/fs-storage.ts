import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import type { Storage, ParsedArticle, CityInfo } from './storage.js';
import { gitCommitAndPush } from './git.js';

export class FsStorage implements Storage {
  constructor(private contentDir: string) {}

  async listCities(): Promise<CityInfo[]> {
    if (!fs.existsSync(this.contentDir)) return [];
    const dirs = fs
      .readdirSync(this.contentDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    return dirs.map((slug) => {
      const cityDir = path.join(this.contentDir, slug);
      const articleFiles = fs
        .readdirSync(cityDir)
        .filter((f) => f.endsWith('.md'))
        .sort();
      return { slug, articleFiles };
    });
  }

  async listArticleFiles(citySlug: string): Promise<string[]> {
    const cityDir = path.join(this.contentDir, citySlug);
    if (!fs.existsSync(cityDir)) return [];
    return fs
      .readdirSync(cityDir)
      .filter((f) => f.endsWith('.md'))
      .sort();
  }

  async getArticle(citySlug: string, fileName: string): Promise<ParsedArticle> {
    const filePath = path.join(this.contentDir, citySlug, fileName);
    const raw = fs.readFileSync(filePath, 'utf-8');
    const { data: frontmatter, content: body } = matter(raw);
    return { frontmatter, body: body.trim() };
  }

  async saveArticle(
    citySlug: string,
    fileName: string,
    frontmatter: Record<string, any>,
    body: string,
  ) {
    frontmatter.updatedDate = new Date().toISOString();

    const filePath = path.join(this.contentDir, citySlug, fileName);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const output = matter.stringify('\n' + body.trim() + '\n', frontmatter);
    fs.writeFileSync(filePath, output, 'utf-8');

    const slug = fileName.replace(/\.md$/, '');
    return gitCommitAndPush(
      `blog/src/content/blog/${citySlug}/${fileName}`,
      `Update ${citySlug}/${slug}: content updated`,
    );
  }
}
