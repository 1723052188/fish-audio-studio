import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';

import accountRouter from './routes/account.js';
import modelsRouter from './routes/models.js';
import ttsRouter from './routes/tts.js';
import voiceDesignRouter from './routes/voiceDesign.js';
import asrRouter from './routes/asr.js';
import { ApiError } from './lib/fishClient.js';
import { getActiveProxyUrl } from './lib/proxyFetch.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root (and fallback to server/.env)
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/account', accountRouter);
app.use('/api/models', modelsRouter);
app.use('/api', ttsRouter);
app.use('/api/voice-design', voiceDesignRouter);
app.use('/api/asr', asrRouter);

// Serve built frontend in production if client/dist exists
const clientDist = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Unified error handler
app.use((err, _req, res, _next) => {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      status: err.status,
      message: err.message,
      details: err.details,
    });
  }

  if (err?.name === 'MulterError') {
    return res.status(400).json({
      status: 400,
      message: `文件上传错误: ${err.message}`,
    });
  }

  console.error('[Server Error]', err);
  res.status(500).json({
    status: 500,
    message: err?.message || '服务器内部错误',
  });
});

app.listen(PORT, () => {
  const proxyUrl = getActiveProxyUrl();
  console.log(`🐟 Fish Audio Studio Server running at http://localhost:${PORT}`);
  if (proxyUrl) {
    console.log(`🌐 Outbound HTTP/HTTPS Proxy enabled: ${proxyUrl}`);
  } else {
    console.log(`🌐 Outbound connection: Direct (no proxy detected)`);
  }
});
