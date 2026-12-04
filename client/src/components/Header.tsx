import React from 'react';
import {
  AudioWaveform,
  FileAudio,
  KeyRound,
  Library,
  Moon,
  Sparkles,
  Sun,
  Wallet,
} from 'lucide-react';
import type { AccountStatusResponse } from '../types/fish';

export type AppTab = 'tts' | 'models' | 'design' | 'asr';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  accountStatus: AccountStatusResponse | null;
  hasEnvKey: boolean;
  hasLocalKey: boolean;
  onOpenApiModal: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const TABS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'tts', label: 'TTS 合成工作台', icon: AudioWaveform },
  { id: 'models', label: '声音模型库', icon: Library },
  { id: 'design', label: 'AI 声音设计', icon: Sparkles },
  { id: 'asr', label: '语音转文本', icon: FileAudio },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  accountStatus,
  hasEnvKey,
  hasLocalKey,
  onOpenApiModal,
  theme,
  onToggleTheme,
}) => {
  const isConnected = Boolean(accountStatus?.connected);
  const creditText = accountStatus?.credit?.available_credit ?? accountStatus?.credit?.credit;
  const keyConfigured = isConnected || hasEnvKey || hasLocalKey;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-sm shadow-cyan-500/25">
            <AudioWaveform className="w-5 h-5" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-base font-bold tracking-tight leading-none text-slate-900 dark:text-white">
              Fish Audio Studio
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              S3 Pro · Drama 3 · 全功能语音工作台
            </p>
          </div>
        </div>

        {/* Navigation tabs */}
        <nav className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenApiModal}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
              isConnected
                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40'
                : keyConfigured
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 animate-pulse'
            }`}
            title="配置 Fish Audio API Key 与查看余额"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected
                  ? 'bg-emerald-500'
                  : keyConfigured
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
            />
            {isConnected && creditText !== undefined ? (
              <span className="flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                <span className="font-mono">${Number(creditText).toFixed(2)}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {isConnected ? '已连接' : keyConfigured ? '点击验证 Key' : '配置 API Key'}
                </span>
              </span>
            )}
          </button>

          <button
            onClick={onToggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            aria-label="切换主题"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  );
};
