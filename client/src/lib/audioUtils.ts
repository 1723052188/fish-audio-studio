import type { TimestampSegment } from '../types/fish';

/**
 * Wraps headerless 16-bit mono PCM bytes into a playable WAV Blob.
 */
export function pcmToWavBlob(pcmBuffer: ArrayBuffer, sampleRate = 44100): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.byteLength;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  new Uint8Array(buffer, 44).set(new Uint8Array(pcmBuffer));
  return new Blob([buffer], { type: 'audio/wav' });
}

export function base64ToBlob(base64: string, mimeType = 'audio/wav'): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatCaptionTimestamp(sec: number, separator: ',' | '.'): string {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')}${separator}${String(ms).padStart(3, '0')}`;
}

interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

/**
 * Groups word/char-level timestamp segments into readable subtitle cues (~maxChars chars or pause > 0.6s).
 */
export function groupSegmentsIntoCues(segments: TimestampSegment[], maxChars = 26): CaptionCue[] {
  if (!segments || segments.length === 0) return [];

  const cues: CaptionCue[] = [];
  let curText = '';
  let curStart = segments[0].start;
  let curEnd = segments[0].end;

  const isAsciiWord = (s: string) => /^[A-Za-z0-9'-]+$/.test(s);

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const token = seg.text || '';
    const gap = i > 0 ? seg.start - curEnd : 0;
    const needsSpace = curText.length > 0 && isAsciiWord(token) && /[A-Za-z0-9]$/.test(curText);
    const candidate = curText + (needsSpace ? ' ' : '') + token;

    if (curText.length > 0 && (candidate.length > maxChars || gap > 0.65)) {
      cues.push({ start: curStart, end: curEnd, text: curText.trim() });
      curText = token;
      curStart = seg.start;
      curEnd = seg.end;
    } else {
      curText = candidate;
      curEnd = Math.max(curEnd, seg.end);
    }
  }

  if (curText.trim()) {
    cues.push({ start: curStart, end: curEnd, text: curText.trim() });
  }

  return cues;
}

export function buildSrt(segments: TimestampSegment[]): string {
  const cues = groupSegmentsIntoCues(segments);
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatCaptionTimestamp(cue.start, ',')} --> ${formatCaptionTimestamp(
          cue.end,
          ','
        )}\n${cue.text}\n`
    )
    .join('\n');
}

export function buildVtt(segments: TimestampSegment[]): string {
  const cues = groupSegmentsIntoCues(segments);
  const body = cues
    .map(
      (cue) =>
        `${formatCaptionTimestamp(cue.start, '.')} --> ${formatCaptionTimestamp(cue.end, '.')}\n${
          cue.text
        }\n`
    )
    .join('\n');
  return `WEBVTT\n\n${body}`;
}
