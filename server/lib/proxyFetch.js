import { execSync } from 'node:child_process';
import { Agent, ProxyAgent, fetch as undiciFetch } from 'undici';

let cachedDispatcher = null;
let cachedProxyUrl = null;
let initialized = false;

function normalizeProxyUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let s = raw.trim();
  if (!s) return null;

  // Handle Windows ProxyServer format like "http=127.0.0.1:7897;https=127.0.0.1:7897"
  if (s.includes('=')) {
    const parts = s.split(';').map((p) => p.trim());
    const httpsEntry = parts.find((p) => p.toLowerCase().startsWith('https='));
    const httpEntry = parts.find((p) => p.toLowerCase().startsWith('http='));
    const chosen = httpsEntry || httpEntry;
    if (!chosen) return null;
    s = chosen.split('=')[1]?.trim() || '';
  }

  if (!s) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s)) {
    s = `http://${s}`;
  }

  // undici ProxyAgent supports http:// and https:// proxies
  if (!/^https?:\/\//i.test(s)) {
    return null;
  }
  return s;
}

function readWindowsSystemProxy() {
  if (process.platform !== 'win32') return null;
  try {
    const out = execSync(
      'reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings"',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const enabledMatch = out.match(/ProxyEnable\s+REG_DWORD\s+0x([0-9a-fA-F]+)/i);
    if (!enabledMatch || parseInt(enabledMatch[1], 16) !== 1) {
      return null;
    }
    const serverMatch = out.match(/ProxyServer\s+REG_SZ\s+(.+)/i);
    if (!serverMatch) return null;
    return normalizeProxyUrl(serverMatch[1]);
  } catch {
    return null;
  }
}

export function detectProxyUrl() {
  const disable = (process.env.DISABLE_PROXY || '').toLowerCase();
  if (disable === '1' || disable === 'true') return null;

  const candidates = [
    process.env.PROXY_URL,
    process.env.HTTPS_PROXY,
    process.env.https_proxy,
    process.env.HTTP_PROXY,
    process.env.http_proxy,
    process.env.ALL_PROXY,
    process.env.all_proxy,
  ];

  for (const c of candidates) {
    const normalized = normalizeProxyUrl(c);
    if (normalized) return normalized;
  }

  return readWindowsSystemProxy();
}

export function initProxyDispatcher() {
  if (initialized) {
    return { dispatcher: cachedDispatcher, proxyUrl: cachedProxyUrl };
  }
  initialized = true;
  cachedProxyUrl = detectProxyUrl();

  const commonOpts = {
    connect: { timeout: 30_000 },
    headersTimeout: 180_000,
    bodyTimeout: 300_000,
  };

  if (cachedProxyUrl) {
    cachedDispatcher = new ProxyAgent({
      uri: cachedProxyUrl,
      ...commonOpts,
    });
  } else {
    cachedDispatcher = new Agent(commonOpts);
  }

  return { dispatcher: cachedDispatcher, proxyUrl: cachedProxyUrl };
}

export function getActiveProxyUrl() {
  if (!initialized) initProxyDispatcher();
  return cachedProxyUrl;
}

export function fishFetch(url, options = {}) {
  const { dispatcher } = initProxyDispatcher();
  return undiciFetch(url, {
    ...options,
    dispatcher,
  });
}
