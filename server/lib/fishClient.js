import { encode as msgpackEncode } from '@msgpack/msgpack';
import { fishFetch } from './proxyFetch.js';

export { fishFetch };
export const FISH_API_BASE = 'https://api.fish.audio';

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function resolveApiKey(req) {
  const headerKey = req.headers['x-fish-api-key'];
  const key = (typeof headerKey === 'string' && headerKey.trim())
    ? headerKey.trim()
    : (process.env.FISH_API_KEY || '').trim();

  if (!key) {
    throw new ApiError(
      401,
      '未配置 Fish Audio API Key。请在页面右上角「API 设置」中输入，或在项目根目录 .env 中设置 FISH_API_KEY。'
    );
  }
  return key;
}

export function hasEnvApiKey() {
  return Boolean((process.env.FISH_API_KEY || '').trim());
}

export async function parseFishError(res) {
  const status = res.status || 500;
  let bodyText = '';
  try {
    bodyText = await res.text();
  } catch {
    bodyText = '';
  }

  let parsed = null;
  if (bodyText) {
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      parsed = null;
    }
  }

  const message =
    parsed?.message ||
    parsed?.detail ||
    parsed?.error ||
    (bodyText ? bodyText.slice(0, 300) : `Fish Audio API 请求失败 (HTTP ${status})`);

  return new ApiError(status, message, parsed);
}

export async function fishFetchJson(path, { apiKey, method = 'GET', headers = {}, body } = {}) {
  const url = `${FISH_API_BASE}${path}`;
  const finalHeaders = {
    Authorization: `Bearer ${apiKey}`,
    ...headers,
  };

  let finalBody = body;
  if (body !== undefined && !(body instanceof FormData) && !(body instanceof Uint8Array) && !Buffer.isBuffer(body) && typeof body !== 'string') {
    finalHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  const res = await fishFetch(url, {
    method,
    headers: finalHeaders,
    body: finalBody,
  });

  if (!res.ok) {
    throw await parseFishError(res);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return await res.json();
  }
  const text = await res.text();
  return text ? { ok: true, raw: text } : { ok: true };
}

export function encodeMsgpackBody(payload) {
  return Buffer.from(msgpackEncode(payload));
}

/**
 * Parses an SSE stream from POST /v1/tts/stream/with-timestamp
 * Follows official Fish Audio spec:
 * - Base64-decode audio_base64 from every event and concatenate in arrival order
 * - Latest-wins alignment snapshot per chunk_seq
 * - Global timeline adds chunk_audio_offset_sec to each segment start/end
 */
export async function parseTtsTimestampSSE(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');

  let buffer = '';
  const audioChunks = [];
  const alignmentByChunk = new Map();
  let eventCount = 0;

  const processEventBlock = (block) => {
    const lines = block.split(/\r?\n/);
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;

    const rawData = dataLines.join('\n').trim();
    if (!rawData || rawData === '[DONE]') return;

    let evt;
    try {
      evt = JSON.parse(rawData);
    } catch {
      return;
    }

    eventCount += 1;

    if (typeof evt.audio_base64 === 'string' && evt.audio_base64.length > 0) {
      audioChunks.push(Buffer.from(evt.audio_base64, 'base64'));
    }

    if (evt.alignment && typeof evt.chunk_seq === 'number') {
      alignmentByChunk.set(evt.chunk_seq, {
        chunkSeq: evt.chunk_seq,
        content: evt.content || '',
        offset: typeof evt.chunk_audio_offset_sec === 'number' ? evt.chunk_audio_offset_sec : 0,
        alignment: evt.alignment,
      });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx;
    while ((sepIdx = buffer.search(/\r?\n\r?\n/)) !== -1) {
      const match = buffer.match(/\r?\n\r?\n/);
      const block = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + match[0].length);
      processEventBlock(block);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  const audioBuffer = Buffer.concat(audioChunks);

  // Build global timeline sorted by chunk_seq
  const sortedChunks = Array.from(alignmentByChunk.values()).sort((a, b) => a.chunkSeq - b.chunkSeq);
  const segments = [];
  let totalDuration = 0;

  for (const chunk of sortedChunks) {
    const offset = chunk.offset || 0;
    const chunkDuration = Number(chunk.alignment?.audio_duration) || 0;
    if (offset + chunkDuration > totalDuration) {
      totalDuration = offset + chunkDuration;
    }

    const chunkSegments = Array.isArray(chunk.alignment?.segments) ? chunk.alignment.segments : [];
    for (const seg of chunkSegments) {
      const start = Number((Number(seg.start || 0) + offset).toFixed(3));
      const end = Number((Number(seg.end || 0) + offset).toFixed(3));
      if (end > totalDuration) totalDuration = end;
      segments.push({
        text: String(seg.text ?? ''),
        start,
        end,
      });
    }
  }

  return {
    audioBuffer,
    segments,
    duration: totalDuration > 0 ? Number(totalDuration.toFixed(3)) : null,
    eventCount,
  };
}
