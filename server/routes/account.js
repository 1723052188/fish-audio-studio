import { Router } from 'express';
import { fishFetchJson, hasEnvApiKey, resolveApiKey } from '../lib/fishClient.js';

const router = Router();

/**
 * GET /api/account/config
 * Returns whether backend .env has a key configured (never returns the raw key).
 */
router.get('/config', (_req, res) => {
  res.json({
    hasEnvKey: hasEnvApiKey(),
  });
});

/**
 * GET /api/account/status
 * Queries GET /apikey/self, GET /wallet/self/api-credit, and GET /wallet/self/package in parallel.
 */
router.get('/status', async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);

    const [keyResult, creditResult, packageResult] = await Promise.allSettled([
      fishFetchJson('/apikey/self', { apiKey }),
      fishFetchJson('/wallet/self/api-credit?check_free_credit=true', { apiKey }),
      fishFetchJson('/wallet/self/package', { apiKey }),
    ]);

    if (keyResult.status === 'rejected') {
      throw keyResult.reason;
    }

    res.json({
      connected: true,
      hasEnvKey: hasEnvApiKey(),
      apiKeyInfo: keyResult.value,
      credit: creditResult.status === 'fulfilled' ? creditResult.value : null,
      creditError: creditResult.status === 'rejected' ? creditResult.reason?.message : null,
      packageInfo: packageResult.status === 'fulfilled' ? packageResult.value : null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
