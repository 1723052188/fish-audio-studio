import { Router } from 'express';
import multer from 'multer';
import {
  ApiError,
  FISH_API_BASE,
  encodeMsgpackBody,
  fishFetch,
  parseFishError,
  parseTtsTimestampSSE,
  resolveApiKey,
} from '../lib/fishClient.js';
import {
  clearHistory,
  deleteHistoryItem,
  getHistoryItem,
  listHistory,
  saveHistoryItem,
} from '../lib/historyStore.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 10,
  },
});

const ALLOWED_MODELS = new Set([
  's3-pro',
  's3-pro-free',
  'drama-3',
  's2.1-pro',
  's2.1-pro-free',
  's2-pro',
  's1',
]);

const ALLOWED_FORMATS = new Set(['mp3', 'wav', 'pcm', 'opus']);
const ALLOWED_LATENCIES = new Set(['balanced', 'normal', 'low']);

function parseJsonField(val, fallback = null) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

/**
 * POST /api/tts
 * Supports both application/json and multipart/form-data (for zero-shot inline reference audio files).
 * Automatically uses application/msgpack when inline `references` are supplied.
 * Supports `with_timestamps: true` via POST /v1/tts/stream/with-timestamp.
 */
router.post('/tts', upload.array('reference_audios', 10), async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    const startedAt = Date.now();

    // Support JSON body OR multipart form-data with JSON `payload` field
    const input = req.body?.payload
      ? parseJsonField(req.body.payload, {})
      : (req.body || {});

    const text = String(input.text || '').trim();
    if (!text) {
      throw new ApiError(400, '请输入要合成的文本内容 (text)');
    }

    const model = ALLOWED_MODELS.has(input.model) ? input.model : 's3-pro';
    const format = ALLOWED_FORMATS.has(input.format) ? input.format : 'mp3';
    const withTimestamps = Boolean(input.with_timestamps);

    let latency = ALLOWED_LATENCIES.has(input.latency) ? input.latency : 'balanced';
    // Official spec: s3-pro-free does not support latency: "low"
    if (model === 's3-pro-free' && latency === 'low') {
      latency = 'balanced';
    }

    const payload = {
      text,
      format,
      latency,
      normalize: input.normalize !== false,
    };

    // Language hint (BCP-47, <=35 chars, [A-Za-z0-9_-]*)
    if (typeof input.language === 'string' && input.language.trim() && input.language.trim() !== 'auto') {
      const lang = input.language.trim();
      if (lang.length > 35 || !/^[A-Za-z0-9_-]+$/.test(lang)) {
        throw new ApiError(400, 'language 参数必须是合法的 BCP-47 标签（仅字母、数字、-、_，最多35字符）');
      }
      payload.language = lang;
    }

    // Sample rate
    if (input.sample_rate !== undefined && input.sample_rate !== null && input.sample_rate !== '') {
      const sr = Number(input.sample_rate);
      if (Number.isInteger(sr) && sr > 0) {
        payload.sample_rate = sr;
      }
    }

    // Format-specific bitrate
    if (format === 'mp3' && [64, 128, 192].includes(Number(input.mp3_bitrate))) {
      payload.mp3_bitrate = Number(input.mp3_bitrate);
    }
    if (format === 'opus' && [-1000, 24000, 32000, 48000, 64000].includes(Number(input.opus_bitrate))) {
      payload.opus_bitrate = Number(input.opus_bitrate);
    }

    // Prosody
    if (input.prosody && typeof input.prosody === 'object') {
      const prosody = {};
      if (input.prosody.speed !== undefined) {
        prosody.speed = Math.min(2.0, Math.max(0.5, Number(input.prosody.speed)));
      }
      if (input.prosody.volume !== undefined) {
        prosody.volume = Math.min(20, Math.max(-20, Number(input.prosody.volume)));
      }
      if (typeof input.prosody.normalize_loudness === 'boolean') {
        prosody.normalize_loudness = input.prosody.normalize_loudness;
      }
      if (Object.keys(prosody).length > 0) {
        payload.prosody = prosody;
      }
    }

    // Sampling & chunking controls (optional)
    if (input.temperature !== undefined && input.temperature !== null) {
      payload.temperature = Math.min(1, Math.max(0, Number(input.temperature)));
    }
    if (input.top_p !== undefined && input.top_p !== null) {
      payload.top_p = Math.min(1, Math.max(0, Number(input.top_p)));
    }
    if (input.repetition_penalty !== undefined && input.repetition_penalty !== null) {
      payload.repetition_penalty = Number(input.repetition_penalty);
    }
    if (input.chunk_length !== undefined && input.chunk_length !== null) {
      payload.chunk_length = Math.min(300, Math.max(100, Math.round(Number(input.chunk_length))));
    }
    if (input.min_chunk_length !== undefined && input.min_chunk_length !== null) {
      payload.min_chunk_length = Math.min(100, Math.max(0, Math.round(Number(input.min_chunk_length))));
    }
    if (input.max_new_tokens !== undefined && input.max_new_tokens !== null) {
      payload.max_new_tokens = Math.max(64, Math.round(Number(input.max_new_tokens)));
    }
    if (typeof input.condition_on_previous_chunks === 'boolean') {
      payload.condition_on_previous_chunks = input.condition_on_previous_chunks;
    }
    if (input.early_stop_threshold !== undefined && input.early_stop_threshold !== null) {
      payload.early_stop_threshold = Math.min(1, Math.max(0, Number(input.early_stop_threshold)));
    }
    if (Array.isArray(input.features) && input.features.length > 0) {
      payload.features = input.features.map((f) => String(f));
    }

    // Inline pronunciation dictionary
    if (Array.isArray(input.pronunciation_items) && input.pronunciation_items.length > 0) {
      const validItems = input.pronunciation_items
        .filter((it) => it && String(it.key || '').trim() && String(it.value || '').trim())
        .map((it) => ({
          key: String(it.key),
          value: String(it.value),
          type: it.type === 'alias' ? 'alias' : 'phoneme',
          case_sensitive: Boolean(it.case_sensitive),
        }));
      if (validItems.length > 0) {
        payload.pronunciation_dictionary = [{ items: validItems }];
      }
    }

    // Voice reference: either inline zero-shot references (MessagePack) OR reference_id(s)
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const inlineRefsMeta = Array.isArray(input.inline_references) ? input.inline_references : [];
    const references = [];

    // 1) Uploaded multipart files
    if (uploadedFiles.length > 0) {
      const texts = Array.isArray(input.reference_texts) ? input.reference_texts : [];
      uploadedFiles.forEach((file, idx) => {
        references.push({
          audio: new Uint8Array(file.buffer),
          text: String(texts[idx] ?? ''),
        });
      });
    }

    // 2) Or base64 references (e.g., sent directly from Voice Design Lab!)
    if (references.length === 0 && inlineRefsMeta.length > 0) {
      for (const ref of inlineRefsMeta) {
        if (ref && typeof ref.audio_base64 === 'string' && ref.audio_base64.length > 0) {
          references.push({
            audio: new Uint8Array(Buffer.from(ref.audio_base64, 'base64')),
            text: String(ref.text ?? ''),
          });
        }
      }
    }

    let useMsgpack = false;
    if (references.length > 0) {
      payload.references = references;
      useMsgpack = true;
    } else if (Array.isArray(input.reference_id)) {
      const ids = input.reference_id.map((id) => String(id || '').trim()).filter(Boolean);
      if (ids.length > 0) {
        payload.reference_id = ids;
      }
    } else if (typeof input.reference_id === 'string' && input.reference_id.trim()) {
      payload.reference_id = input.reference_id.trim();
    }

    const endpoint = withTimestamps
      ? `${FISH_API_BASE}/v1/tts/stream/with-timestamp`
      : `${FISH_API_BASE}/v1/tts`;

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      model,
      'Content-Type': useMsgpack ? 'application/msgpack' : 'application/json',
    };

    const body = useMsgpack ? encodeMsgpackBody(payload) : JSON.stringify(payload);

    const upstream = await fishFetch(endpoint, {
      method: 'POST',
      headers,
      body,
    });

    if (!upstream.ok) {
      throw await parseFishError(upstream);
    }

    let audioBuffer;
    let segments = null;
    let duration = null;

    if (withTimestamps) {
      const parsed = await parseTtsTimestampSSE(upstream);
      audioBuffer = parsed.audioBuffer;
      segments = parsed.segments;
      duration = parsed.duration;
    } else {
      const arrayBuf = await upstream.arrayBuffer();
      audioBuffer = Buffer.from(arrayBuf);
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      throw new ApiError(502, 'Fish Audio API 返回了空音频数据');
    }

    const elapsedMs = Date.now() - startedAt;

    const saved = saveHistoryItem({
      buffer: audioBuffer,
      format,
      duration,
      segments,
      elapsedMs,
      meta: {
        text,
        model,
        format,
        sample_rate: payload.sample_rate || (format === 'opus' ? 48000 : 44100),
        mp3_bitrate: payload.mp3_bitrate || null,
        opus_bitrate: payload.opus_bitrate || null,
        latency,
        language: payload.language || 'auto',
        prosody: payload.prosody || { speed: 1, volume: 0, normalize_loudness: true },
        voiceName: input.voice_name || (useMsgpack ? '零样本声音克隆' : '默认随机音色'),
        reference_id: payload.reference_id || null,
        voiceMode: useMsgpack ? 'zero-shot' : (Array.isArray(payload.reference_id) ? 'multi-speaker' : (payload.reference_id ? 'model' : 'default')),
        withTimestamps,
      },
    });

    res.json(saved);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/history
 */
router.get('/history', (_req, res) => {
  res.json({ items: listHistory() });
});

/**
 * GET /api/history/:id/audio
 */
router.get('/history/:id/audio', (req, res, next) => {
  const found = getHistoryItem(req.params.id);
  if (!found) {
    return next(new ApiError(404, '找不到对应的历史音频文件'));
  }

  const { item, filePath } = found;
  res.setHeader('Content-Type', item.mimeType);
  if (req.query.download === '1') {
    const safeModel = String(item.meta?.model || 'tts').replace(/[^a-zA-Z0-9._-]/g, '_');
    const filename = `fish-${safeModel}-${item.id}.${item.format}`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.sendFile(filePath);
});

/**
 * DELETE /api/history/:id
 */
router.delete('/history/:id', (req, res, next) => {
  const ok = deleteHistoryItem(req.params.id);
  if (!ok) {
    return next(new ApiError(404, '历史记录不存在'));
  }
  res.json({ ok: true });
});

/**
 * DELETE /api/history
 */
router.delete('/history', (_req, res) => {
  clearHistory();
  res.json({ ok: true });
});

export default router;
