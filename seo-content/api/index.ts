import { createApp } from '../server/app.js';

// Vercel serverless entry — exports the Express app as a handler.
// Vercel invokes this for every /api/* request.

let appPromise: ReturnType<typeof createApp> | null = null;

function getApp() {
  if (!appPromise) appPromise = createApp();
  return appPromise;
}

export default async function handler(req: any, res: any) {
  const app = await getApp();
  return app(req, res);
}
