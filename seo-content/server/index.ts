import { createApp } from './app.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 4002;

const app = await createApp();

app.listen(PORT, () => {
  console.log(`Dashboard API server running at http://localhost:${PORT}`);
});
