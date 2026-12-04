import React, { useCallback, useEffect, useState } from 'react';
import { Header, type AppTab } from './components/Header';
import { ApiKeyModal } from './components/ApiKeyModal';
import { TtsStudio } from './components/TtsStudio';
import { VoiceModelBrowser } from './components/VoiceModelBrowser';
import { VoiceDesignLab } from './components/VoiceDesignLab';
import { AsrWorkbench } from './components/AsrWorkbench';
import type { AccountStatusResponse, SelectedVoice, ZeroShotClip } from './types/fish';
import { fetchAccountStatus, fetchServerConfig, getStoredApiKey } from './lib/api';

const FAVORITES_KEY = 'fish_audio_favorite_voices';
const THEME_KEY = 'fish_audio_theme';

function loadFavorites(): SelectedVoice[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('tts');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'dark';
    }
  });

  // Account & API Key
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [hasEnvKey, setHasEnvKey] = useState(false);
  const [accountStatus, setAccountStatus] = useState<AccountStatusResponse | null>(null);

  // Shared voice selection & favorites
  const [selectedVoice, setSelectedVoice] = useState<SelectedVoice | null>(null);
  const [favorites, setFavorites] = useState<SelectedVoice[]>(loadFavorites);
  const [targetSpeakerIndex, setTargetSpeakerIndex] = useState<number | null>(null);

  // Cross-tab payloads
  const [incomingText, setIncomingText] = useState<{ id: number; text: string } | null>(null);
  const [incomingZeroShot, setIncomingZeroShot] = useState<{
    id: number;
    clip: ZeroShotClip;
  } | null>(null);
  const [incomingSpeakerVoice, setIncomingSpeakerVoice] = useState<{
    id: number;
    speakerIndex: number;
    voice: SelectedVoice;
  } | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Initial check: server .env key & account status
  useEffect(() => {
    const init = async () => {
      try {
        const cfg = await fetchServerConfig();
        setHasEnvKey(cfg.hasEnvKey);
        const localKey = getStoredApiKey();
        if (cfg.hasEnvKey || localKey) {
          const status = await fetchAccountStatus();
          setAccountStatus(status);
        }
      } catch {
        // user can configure key via modal
      }
    };
    init();
  }, []);

  const handleToggleFavorite = useCallback((voice: SelectedVoice) => {
    setFavorites((prev) => {
      const exists = prev.some((v) => v.id === voice.id);
      const next = exists ? prev.filter((v) => v.id !== voice.id) : [voice, ...prev];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleUseVoiceFromLibrary = useCallback(
    (voice: SelectedVoice) => {
      if (targetSpeakerIndex !== null) {
        setIncomingSpeakerVoice({
          id: Date.now(),
          speakerIndex: targetSpeakerIndex,
          voice,
        });
        setTargetSpeakerIndex(null);
      } else {
        setSelectedVoice(voice);
      }
      setActiveTab('tts');
    },
    [targetSpeakerIndex]
  );

  const handleOpenVoiceLibrary = useCallback((speakerIdx?: number) => {
    setTargetSpeakerIndex(speakerIdx !== undefined ? speakerIdx : null);
    setActiveTab('models');
  }, []);

  const handleSendAsZeroShot = useCallback((clip: ZeroShotClip) => {
    setIncomingZeroShot({ id: Date.now(), clip });
    setActiveTab('tts');
  }, []);

  const handleSendTextToTts = useCallback((text: string) => {
    setIncomingText({ id: Date.now(), text });
    setActiveTab('tts');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab !== 'models') setTargetSpeakerIndex(null);
          setActiveTab(tab);
        }}
        accountStatus={accountStatus}
        hasEnvKey={hasEnvKey}
        hasLocalKey={Boolean(getStoredApiKey())}
        onOpenApiModal={() => setApiModalOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        <div className={activeTab === 'tts' ? 'block' : 'hidden'}>
          <TtsStudio
            selectedVoice={selectedVoice}
            onSelectVoice={setSelectedVoice}
            savedVoices={favorites}
            onOpenVoiceLibrary={handleOpenVoiceLibrary}
            incomingText={incomingText}
            incomingZeroShot={incomingZeroShot}
            incomingSpeakerVoice={incomingSpeakerVoice}
            onOpenApiModal={() => setApiModalOpen(true)}
          />
        </div>

        {activeTab === 'models' && (
          <VoiceModelBrowser
            selectedVoiceId={selectedVoice?.id}
            targetSpeakerIndex={targetSpeakerIndex}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onUseVoice={handleUseVoiceFromLibrary}
            onCancelTargetSpeaker={() => setTargetSpeakerIndex(null)}
            onOpenApiModal={() => setApiModalOpen(true)}
          />
        )}

        {activeTab === 'design' && (
          <VoiceDesignLab
            onSendAsZeroShot={handleSendAsZeroShot}
            onOpenApiModal={() => setApiModalOpen(true)}
          />
        )}

        {activeTab === 'asr' && (
          <AsrWorkbench
            onSendTextToTts={handleSendTextToTts}
            onOpenApiModal={() => setApiModalOpen(true)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 dark:border-slate-800/80 py-3 px-4 text-center text-[11px] text-slate-400">
        Fish Audio Studio · 基于 Fish Audio 官方 REST / MessagePack / SSE API 构建（TTS · 64+ 情绪语气控制 · 多角色对话 · 词级时间戳 · 声音模型库 · 零样本克隆 · AI 造声 · ASR 语音转文本）
      </footer>

      <ApiKeyModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        hasEnvKey={hasEnvKey}
        accountStatus={accountStatus}
        onStatusUpdated={setAccountStatus}
      />
    </div>
  );
}
