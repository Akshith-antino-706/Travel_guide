import type { Storage } from './storage.js';

// Factory: auto-detect environment and return the right storage adapter.
// Local dev → filesystem, deployed (GITHUB_TOKEN present) → GitHub API.

export async function createStorage(localContentDir: string): Promise<Storage> {
  if (process.env.GITHUB_TOKEN) {
    const { GitHubStorage } = await import('./github-storage.js');
    console.log('[storage] Using GitHub API storage');
    return new GitHubStorage();
  }

  const { FsStorage } = await import('./fs-storage.js');
  console.log(`[storage] Using filesystem storage: ${localContentDir}`);
  return new FsStorage(localContentDir);
}
