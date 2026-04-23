import matter from 'gray-matter';
import type { Storage, ParsedArticle, CityInfo } from './storage.js';

// GitHub Contents API storage adapter.
// Reads/writes markdown files via the GitHub REST API, so the admin
// can run fully deployed without filesystem access.

interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  /** Path inside the repo to the blog content, e.g. "blog/src/content/blog" */
  contentPath: string;
}

function getConfig(): GitHubConfig {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER || 'gauravvermatechno';
  const repo = process.env.GITHUB_REPO || 'rayna-travel-guide-app';
  const branch = process.env.GITHUB_BRANCH || 'main';
  const contentPath = process.env.GITHUB_CONTENT_PATH || 'blog/src/content/blog';

  if (!token) throw new Error('GITHUB_TOKEN is required for deployed mode');

  return { token, owner, repo, branch, contentPath };
}

async function ghFetch(path: string, config: GitHubConfig, options?: RequestInit) {
  const url = `https://api.github.com/repos/${config.owner}/${config.repo}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status}: ${body}`);
  }

  return res.json();
}

export class GitHubStorage implements Storage {
  private config: GitHubConfig;

  constructor() {
    this.config = getConfig();
  }

  async listCities(): Promise<CityInfo[]> {
    const data = await ghFetch(
      `/contents/${this.config.contentPath}?ref=${this.config.branch}`,
      this.config,
    );

    const dirs = (data as any[])
      .filter((item: any) => item.type === 'dir')
      .map((item: any) => item.name)
      .sort();

    const cities: CityInfo[] = [];
    for (const slug of dirs) {
      const files = await this.listArticleFiles(slug);
      cities.push({ slug, articleFiles: files });
    }

    return cities;
  }

  async listArticleFiles(citySlug: string): Promise<string[]> {
    try {
      const data = await ghFetch(
        `/contents/${this.config.contentPath}/${citySlug}?ref=${this.config.branch}`,
        this.config,
      );

      return (data as any[])
        .filter((item: any) => item.type === 'file' && item.name.endsWith('.md'))
        .map((item: any) => item.name)
        .sort();
    } catch {
      return [];
    }
  }

  async getArticle(citySlug: string, fileName: string): Promise<ParsedArticle> {
    const data = await ghFetch(
      `/contents/${this.config.contentPath}/${citySlug}/${fileName}?ref=${this.config.branch}`,
      this.config,
    );

    const content = Buffer.from((data as any).content, 'base64').toString('utf-8');
    const { data: frontmatter, content: body } = matter(content);
    return { frontmatter, body: body.trim() };
  }

  async saveArticle(
    citySlug: string,
    fileName: string,
    frontmatter: Record<string, any>,
    body: string,
  ) {
    frontmatter.updatedDate = new Date().toISOString();

    const filePath = `${this.config.contentPath}/${citySlug}/${fileName}`;
    const output = matter.stringify('\n' + body.trim() + '\n', frontmatter);
    const contentBase64 = Buffer.from(output).toString('base64');

    // Get current file SHA (required for updates)
    let sha: string | undefined;
    try {
      const existing = await ghFetch(
        `/contents/${filePath}?ref=${this.config.branch}`,
        this.config,
      );
      sha = (existing as any).sha;
    } catch {
      // File doesn't exist yet — creating new
    }

    const slug = fileName.replace(/\.md$/, '');
    const commitMessage = `Update ${citySlug}/${slug}: content updated via SEO admin`;

    const result = await ghFetch(`/contents/${filePath}`, this.config, {
      method: 'PUT',
      body: JSON.stringify({
        message: commitMessage,
        content: contentBase64,
        branch: this.config.branch,
        ...(sha ? { sha } : {}),
      }),
    });

    const commitHash = (result as any).commit?.sha?.substring(0, 7);

    return { pushed: true, commitHash };
  }
}
