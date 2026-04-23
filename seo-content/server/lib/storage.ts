// Storage adapter interface — abstracts file operations so routes
// work identically against local filesystem or GitHub API.

export interface ParsedArticle {
  frontmatter: Record<string, any>;
  body: string;
}

export interface CityInfo {
  slug: string;
  articleFiles: string[];
}

export interface Storage {
  /** List all city directories */
  listCities(): Promise<CityInfo[]>;

  /** List .md filenames in a city directory */
  listArticleFiles(citySlug: string): Promise<string[]>;

  /** Read and parse a markdown article */
  getArticle(citySlug: string, fileName: string): Promise<ParsedArticle>;

  /** Save (create/update) a markdown article, returns git commit info if applicable */
  saveArticle(
    citySlug: string,
    fileName: string,
    frontmatter: Record<string, any>,
    body: string,
  ): Promise<{ pushed: boolean; commitHash?: string; error?: string }>;
}
