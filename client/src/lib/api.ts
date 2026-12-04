import type {
  AccountStatusResponse,
  AsrResponse,
  AudioFormat,
  HistoryItem,
  LatencyMode,
  ModelEntity,
  ModelListResponse,
  PronunciationItem,
  ProsodyControl,
  TtsModelId,
  VoiceDesignResponse,
  ZeroShotClip,
} from '../types/fish';

const API_KEY_STORAGE_KEY = 'fish_audio_api_key';

export function getStoredApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function buildHeaders(extra: Record<string, string> = {}, explicitApiKey?: string): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const key = explicitApiKey !== undefined ? explicitApiKey.trim() : getStoredApiKey().trim();
  if (key) {
    headers['X-Fish-Api-Key'] = key;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `请求失败 (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
    } catch {
      const text = await res.text().catch(() => '');
      if (text) msg = text.slice(0, 200);
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function fetchServerConfig(): Promise<{ hasEnvKey: boolean }> {
  const res = await fetch('/api/account/config');
  return handleResponse(res);
}

export async function fetchAccountStatus(explicitApiKey?: string): Promise<AccountStatusResponse> {
  const res = await fetch('/api/account/status', {
    headers: buildHeaders({}, explicitApiKey),
  });
  return handleResponse(res);
}

export interface ListModelsParams {
  page_size?: number;
  page_number?: number;
  title?: string;
  tag?: string;
  self?: boolean;
  language?: string;
  visibility?: string;
  licensed?: boolean;
  sort_by?: 'score' | 'task_count' | 'created_at';
}

export async function fetchModels(params: ListModelsParams = {}): Promise<ModelListResponse> {
  const qs = new URLSearchParams();
  if (params.page_size) qs.set('page_size', String(params.page_size));
  if (params.page_number) qs.set('page_number', String(params.page_number));
  if (params.title) qs.set('title', params.title);
  if (params.tag) qs.set('tag', params.tag);
  if (params.self) qs.set('self', 'true');
  if (params.language) qs.set('language', params.language);
  if (params.visibility && params.self) qs.set('visibility', params.visibility);
  if (params.licensed && !params.self) qs.set('licensed', 'true');
  if (params.sort_by) qs.set('sort_by', params.sort_by);

  const res = await fetch(`/api/models?${qs.toString()}`, {
    headers: buildHeaders(),
  });
  return handleResponse(res);
}

export async function fetchModelById(id: string): Promise<ModelEntity> {
  const res = await fetch(`/api/models/${encodeURIComponent(id.trim())}`, {
    headers: buildHeaders(),
  });
  return handleResponse(res);
}

export async function createVoiceModel(formData: FormData): Promise<ModelEntity> {
  const res = await fetch('/api/models', {
    method: 'POST',
    headers: buildHeaders(),
    body: formData,
  });
  return handleResponse(res);
}

export async function deleteVoiceModel(id: string): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/models/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(),
  });
  return handleResponse(res);
}

export interface GenerateTtsParams {
  text: string;
  model: TtsModelId;
  format: AudioFormat;
  sample_rate: number | null;
  mp3_bitrate: number;
  opus_bitrate: number;
  latency: LatencyMode;
  language: string;
  normalize: boolean;
  prosody: ProsodyControl;
  temperature?: number;
  top_p?: number;
  repetition_penalty?: number;
  chunk_length?: number;
  min_chunk_length?: number;
  max_new_tokens?: number;
  condition_on_previous_chunks?: boolean;
  early_stop_threshold?: number;
  features?: string[];
  pronunciation_items?: PronunciationItem[];
  reference_id?: string | string[] | null;
  voice_name?: string;
  with_timestamps?: boolean;
  zeroShotClips?: ZeroShotClip[];
}

export async function generateTts(params: GenerateTtsParams): Promise<HistoryItem> {
  const { zeroShotClips, ...rest } = params;

  // If zero-shot clips have binary File objects, use multipart/form-data
  const fileClips = (zeroShotClips || []).filter((c) => c.file);
  const base64Clips = (zeroShotClips || []).filter((c) => !c.file && c.audioBase64);

  if (fileClips.length > 0) {
    const formData = new FormData();
    const payload = {
      ...rest,
      reference_texts: fileClips.map((c) => c.text),
    };
    formData.append('payload', JSON.stringify(payload));
    for (const clip of fileClips) {
      if (clip.file) {
        formData.append('reference_audios', clip.file, clip.name || clip.file.name);
      }
    }

    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: buildHeaders(),
      body: formData,
    });
    return handleResponse(res);
  }

  const body: Record<string, unknown> = { ...rest };
  if (base64Clips.length > 0) {
    body.inline_references = base64Clips.map((c) => ({
      audio_base64: c.audioBase64,
      text: c.text,
    }));
  }

  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
}

export async function fetchHistory(): Promise<{ items: HistoryItem[] }> {
  const res = await fetch('/api/history');
  return handleResponse(res);
}

export async function deleteHistory(id: string): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}

export async function clearAllHistory(): Promise<{ ok: boolean }> {
  const res = await fetch('/api/history', {
    method: 'DELETE',
  });
  return handleResponse(res);
}

export interface VoiceDesignParams {
  instruction: string;
  reference_text?: string;
  language?: string;
  n?: number;
  speed?: number;
  num_step?: number;
  guidance_scale?: number;
  instruct_guidance_scale?: number;
  seed?: number | null;
}

export async function generateVoiceDesign(params: VoiceDesignParams): Promise<VoiceDesignResponse> {
  const res = await fetch('/api/voice-design', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(params),
  });
  return handleResponse(res);
}

export async function transcribeAudio(formData: FormData): Promise<AsrResponse> {
  const res = await fetch('/api/asr', {
    method: 'POST',
    headers: buildHeaders(),
    body: formData,
  });
  return handleResponse(res);
}
