import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data', 'history');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');
const MAX_HISTORY_ITEMS = 100;

const FORMAT_MIME = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  opus: 'audio/ogg',
  pcm: 'application/octet-stream',
};

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readIndex() {
  ensureDir();
  if (!fs.existsSync(INDEX_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(INDEX_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(items) {
  ensureDir();
  fs.writeFileSync(INDEX_FILE, JSON.stringify(items, null, 2), 'utf-8');
}

export function getMimeType(format) {
  return FORMAT_MIME[format] || 'application/octet-stream';
}

export function saveHistoryItem({ buffer, format, meta, segments = null, duration = null, elapsedMs = 0 }) {
  ensureDir();
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const safeFormat = FORMAT_MIME[format] ? format : 'mp3';
  const fileName = `${id}.${safeFormat}`;
  const filePath = path.join(DATA_DIR, fileName);

  fs.writeFileSync(filePath, buffer);

  const record = {
    id,
    createdAt: new Date().toISOString(),
    format: safeFormat,
    mimeType: getMimeType(safeFormat),
    sizeBytes: buffer.length,
    duration,
    elapsedMs,
    segments,
    meta,
    audioUrl: `/api/history/${id}/audio`,
    downloadUrl: `/api/history/${id}/audio?download=1`,
  };

  const items = readIndex();
  items.unshift(record);

  // Prune excess old items
  while (items.length > MAX_HISTORY_ITEMS) {
    const removed = items.pop();
    if (removed) {
      const oldPath = path.join(DATA_DIR, `${removed.id}.${removed.format}`);
      try {
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch {
        // ignore cleanup error
      }
    }
  }

  writeIndex(items);
  return record;
}

export function listHistory() {
  return readIndex();
}

export function getHistoryItem(id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  const items = readIndex();
  const item = items.find((it) => it.id === id);
  if (!item) return null;
  const filePath = path.join(DATA_DIR, `${item.id}.${item.format}`);
  if (!fs.existsSync(filePath)) return null;
  return { item, filePath };
}

export function deleteHistoryItem(id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return false;
  const items = readIndex();
  const idx = items.findIndex((it) => it.id === id);
  if (idx === -1) return false;

  const [removed] = items.splice(idx, 1);
  writeIndex(items);

  const filePath = path.join(DATA_DIR, `${removed.id}.${removed.format}`);
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore
  }
  return true;
}

export function clearHistory() {
  const items = readIndex();
  for (const item of items) {
    const filePath = path.join(DATA_DIR, `${item.id}.${item.format}`);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
  writeIndex([]);
}
