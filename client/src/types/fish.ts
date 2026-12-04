export type TtsModelId =
  | 's3-pro'
  | 's3-pro-free'
  | 'drama-3'
  | 's2.1-pro'
  | 's2.1-pro-free'
  | 's2-pro'
  | 's1';

export type AudioFormat = 'mp3' | 'wav' | 'opus' | 'pcm';
export type LatencyMode = 'balanced' | 'normal' | 'low';

export interface ProsodyControl {
  speed: number;
  volume: number;
  normalize_loudness: boolean;
}

export interface PronunciationItem {
  id: string;
  key: string;
  value: string;
  type: 'phoneme' | 'alias';
  case_sensitive: boolean;
}

export interface TimestampSegment {
  text: string;
  start: number;
  end: number;
}

export interface HistoryItem {
  id: string;
  createdAt: string;
  format: AudioFormat;
  mimeType: string;
  sizeBytes: number;
  duration: number | null;
  elapsedMs: number;
  segments: TimestampSegment[] | null;
  audioUrl: string;
  downloadUrl: string;
  meta: {
    text: string;
    model: TtsModelId;
    format: AudioFormat;
    sample_rate: number;
    mp3_bitrate: number | null;
    opus_bitrate: number | null;
    latency: LatencyMode;
    language: string;
    prosody: ProsodyControl;
    voiceName: string;
    reference_id: string | string[] | null;
    voiceMode: 'default' | 'model' | 'multi-speaker' | 'zero-shot';
    withTimestamps: boolean;
  };
}

export interface AuthorEntity {
  _id: string;
  nickname: string;
  avatar: string;
}

export interface SampleEntity {
  title: string;
  text: string;
  task_id: string;
  audio: string;
}

export interface ModelEntity {
  _id: string;
  type: 'tts' | 'svc';
  title: string;
  description?: string;
  cover_image?: string;
  train_mode?: 'fast' | 'full';
  state: 'created' | 'training' | 'trained' | 'failed';
  tags: string[];
  languages?: string[];
  samples?: SampleEntity[];
  created_at: string;
  updated_at: string;
  visibility: 'public' | 'unlist' | 'private';
  like_count: number;
  mark_count: number;
  shared_count: number;
  task_count: number;
  licensed?: boolean;
  default_text?: string;
  author: AuthorEntity;
}

export interface ModelListResponse {
  total: number;
  items: ModelEntity[];
  has_more?: boolean | null;
}

export interface AccountStatusResponse {
  connected: boolean;
  hasEnvKey: boolean;
  apiKeyInfo: {
    _id: string;
    name: string | null;
    masked_key: string;
    team_id: string;
    key_type: 'classic' | 'scoped';
    scopes?: string[];
    effective_scopes?: string[];
    spend_limit_usd?: string | null;
    spend_limit_reset?: string | null;
    spend_current_usd?: string | null;
    spend_remaining_usd?: string | null;
    spend_limit_exceeded?: boolean;
    created_at?: string | null;
    expires_at?: string | null;
  };
  credit: {
    credit: string;
    available_credit?: string;
    package_credit?: string;
    reserved_credit?: string;
    balance_status?: 'normal' | 'low' | 'empty' | 'zero';
    has_credit?: boolean;
    has_free_credit?: boolean | null;
  } | null;
  creditError?: string | null;
  packageInfo: {
    type: string;
    total: number;
    balance: number;
    extra_balance?: number | null;
    subscription_status?: string | null;
  } | null;
}

export interface VoiceDesignCandidate {
  id: string;
  index: number;
  audio_base64: string;
  sample_rate: number;
  duration_ms: number;
  text?: string | null;
  instruct?: string | null;
  language?: string | null;
}

export interface VoiceDesignResponse {
  candidates: VoiceDesignCandidate[];
}

export interface AsrSpeakerTurn {
  speaker: string;
  text: string;
  start: number;
  end: number;
}

export interface AsrResponse {
  text: string;
  duration: number;
  segments: TimestampSegment[];
  speaker_turns?: AsrSpeakerTurn[];
  language?: string;
  language_code?: string;
  request_id?: string;
}

export interface SelectedVoice {
  id: string;
  title: string;
  cover_image?: string;
  author?: string;
  languages?: string[];
}

export interface ZeroShotClip {
  id: string;
  name: string;
  file?: File;
  audioBase64?: string;
  previewUrl: string;
  text: string;
}
