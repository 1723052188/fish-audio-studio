import { Router } from 'express';
import multer from 'multer';
import { ApiError, FISH_API_BASE, fishFetch, parseFishError, resolveApiKey } from '../lib/fishClient.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 60 * 1024 * 1024, // 60MB
  },
});

const ALLOWED_ASR_MODELS = new Set(['transcribe-2-pro', 'transcribe-1-pro', 'transcribe-1']);

/**
 * POST /api/asr
 * Proxies POST https://api.fish.audio/v1/asr (multipart/form-data).
 */
router.post('/', upload.single('audio'), async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    if (!req.file) {
      throw new ApiError(400, '请上传需要转写的音频文件 (audio)');
    }

    const model = ALLOWED_ASR_MODELS.has(req.body.model)
      ? req.body.model
      : 'transcribe-2-pro';
    const isPro = model === 'transcribe-2-pro' || model === 'transcribe-1-pro';
    const isV2 = model === 'transcribe-2-pro';

    const form = new FormData();
    const audioBlob = new Blob([req.file.buffer], {
      type: req.file.mimetype || 'audio/wav',
    });
    form.append('audio', audioBlob, req.file.originalname || 'audio.wav');

    if (req.body.language && req.body.language !== 'auto') {
      form.append('language', String(req.body.language).trim());
    }

    if (req.body.ignore_timestamps !== undefined) {
      form.append('ignore_timestamps', req.body.ignore_timestamps === 'true' ? 'true' : 'false');
    } else {
      form.append('ignore_timestamps', 'false');
    }

    if (isPro) {
      if (req.body.tag_audio_events !== undefined) {
        form.append('tag_audio_events', req.body.tag_audio_events === 'false' ? 'false' : 'true');
      }

      const diarize = req.body.diarize || 'auto';
      if (['auto', 'true', 'false'].includes(diarize)) {
        form.append('diarize', diarize);
      }

      if (diarize !== 'false') {
        if (req.body.num_speakers && Number(req.body.num_speakers) >= 1) {
          form.append('num_speakers', String(Math.round(Number(req.body.num_speakers))));
        } else {
          if (req.body.min_speakers && Number(req.body.min_speakers) >= 1) {
            form.append('min_speakers', String(Math.round(Number(req.body.min_speakers))));
          }
          if (req.body.max_speakers && Number(req.body.max_speakers) >= 1) {
            form.append('max_speakers', String(Math.round(Number(req.body.max_speakers))));
          }
        }
      }
    }

    if (isV2) {
      if (req.body.text_format && ['written', 'spoken'].includes(req.body.text_format)) {
        form.append('text_format', req.body.text_format);
      }
      if (req.body.verbatim !== undefined) {
        form.append('verbatim', req.body.verbatim === 'false' ? 'false' : 'true');
      }
      if (req.body.keyterms) {
        let terms = [];
        try {
          const parsed = JSON.parse(req.body.keyterms);
          if (Array.isArray(parsed)) terms = parsed;
        } catch {
          terms = String(req.body.keyterms).split(/[\n,，]/);
        }
        for (const t of terms.map((x) => String(x).trim()).filter(Boolean).slice(0, 128)) {
          form.append('keyterms', t);
        }
      }
    }

    const upstream = await fishFetch(`${FISH_API_BASE}/v1/asr`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        model,
      },
      body: form,
    });

    if (!upstream.ok) {
      throw await parseFishError(upstream);
    }

    const data = await upstream.json();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
