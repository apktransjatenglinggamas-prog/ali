import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleGeminiApiRequest } from './server/geminiService.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const currentDir = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(currentDir, 'dist');
const indexFile = path.join(distDir, 'index.html');

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.all('/api/gemini/*', async (req, res, next) => {
  try {
    const handled = await handleGeminiApiRequest(req, res);
    if (!handled) next();
  } catch (err) {
    next(err);
  }
});

if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        const base = path.basename(filePath);
        if (base === 'sw.js' || base === 'index.html' || base === 'manifest.webmanifest') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );

  app.get('*', (_req, res) => {
    if (fs.existsSync(indexFile)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(indexFile);
    } else {
      res.status(404).send('Build output not found.');
    }
  });
} else {
  app.get('*', (_req, res) => {
    res.status(503).send('Application has not been built yet. Run npm run build first.');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
