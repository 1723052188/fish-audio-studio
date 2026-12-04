import { Router } from 'express';
import multer from 'multer';
import { ApiError, FISH_API_BASE, fishFetch, fishFetchJson, parseFishError, resolveApiKey } from '../lib/fishClient.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 30 * 1024 * 1024, // 30MB per file
    files: 21, // up to 20 voices + 1 cover image
  },
});

/**
 * GET /api/models
 * Proxies GET https://api.fish.audio/model with all documented query params.
 */
router.get('/', async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    const params = new URLSearchParams();

    const scalarKeys = [
      'page_size',
      'page_number',
      'title',
      'self',
      'author_id',
      'visibility',
      'licensed',
      'sort_by',
    ];
    for (const k of scalarKeys) {
      const val = req.query[k];
      if (val !== undefined && val !== '') {
        params.append(k, String(val));
      }
    }

    const multiKeys = ['tag', 'language', 'title_language'];
    for (const k of multiKeys) {
      const val = req.query[k];
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== undefined && item !== '') params.append(k, String(item));
        }
      } else if (val !== undefined && val !== '') {
        params.append(k, String(val));
      }
    }

    const qs = params.toString();
    const data = await fishFetchJson(`/model${qs ? `?${qs}` : ''}`, { apiKey });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/models/:id
 * Proxies GET https://api.fish.audio/model/{id}
 */
router.get('/:id', async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    const id = encodeURIComponent(req.params.id);
    const data = await fishFetchJson(`/model/${id}`, { apiKey });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/models
 * Proxies POST https://api.fish.audio/model (multipart/form-data) to create a fast TTS voice clone model.
 */
router.post(
  '/',
  upload.fields([
    { name: 'voices', maxCount: 20 },
    { name: 'cover_image', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const apiKey = resolveApiKey(req);
      const voiceFiles = req.files?.voices || [];
      const coverFiles = req.files?.cover_image || [];

      const title = String(req.body.title || '').trim();
      if (!title) {
        throw new ApiError(400, '模型名称 (title) 不能为空');
      }
      if (voiceFiles.length === 0) {
        throw new ApiError(400, '请至少上传 1 个参考音频文件 (voices)');
      }

      const form = new FormData();
      form.append('type', 'tts');
      form.append('train_mode', 'fast');
      form.append('title', title);

      if (req.body.description) {
        form.append('description', String(req.body.description));
      }
      if (req.body.visibility && ['private', 'unlist', 'public'].includes(req.body.visibility)) {
        form.append('visibility', req.body.visibility);
      } else {
        form.append('visibility', 'private');
      }

      form.append(
        'enhance_audio_quality',
        req.body.enhance_audio_quality === 'false' ? 'false' : 'true'
      );
      if (req.body.generate_sample === 'true') {
        form.append('generate_sample', 'true');
      }

      // Tags (comma-separated or JSON array)
      if (req.body.tags) {
        let tags = [];
        try {
          const parsed = JSON.parse(req.body.tags);
          if (Array.isArray(parsed)) tags = parsed;
        } catch {
          tags = String(req.body.tags).split(/[,，]/);
        }
        for (const tag of tags.map((t) => String(t).trim()).filter(Boolean)) {
          form.append('tags', tag);
        }
      }

      // Optional matching texts (JSON array of strings)
      if (req.body.texts) {
        let texts = [];
        try {
          const parsed = JSON.parse(req.body.texts);
          if (Array.isArray(parsed)) texts = parsed;
        } catch {
          texts = [String(req.body.texts)];
        }
        const hasAnyText = texts.some((t) => String(t || '').trim().length > 0);
        if (hasAnyText) {
          for (const t of texts) {
            form.append('texts', String(t || ''));
          }
        }
      }

      for (const file of voiceFiles) {
        const blob = new Blob([file.buffer], { type: file.mimetype || 'audio/wav' });
        form.append('voices', blob, file.originalname || 'voice.wav');
      }

      if (coverFiles.length > 0) {
        const cover = coverFiles[0];
        const blob = new Blob([cover.buffer], { type: cover.mimetype || 'image/png' });
        form.append('cover_image', blob, cover.originalname || 'cover.png');
      }

      const upstream = await fishFetch(`${FISH_API_BASE}/model`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: form,
      });

      if (!upstream.ok) {
        throw await parseFishError(upstream);
      }

      const data = await upstream.json();
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/models/:id
 * Proxies DELETE https://api.fish.audio/model/{id}
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    const id = encodeURIComponent(req.params.id);
    const data = await fishFetchJson(`/model/${id}`, {
      apiKey,
      method: 'DELETE',
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
