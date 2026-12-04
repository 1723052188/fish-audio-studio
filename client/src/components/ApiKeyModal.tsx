import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
  AlertCircle,
} from 'lucide-react';
import type { AccountStatusResponse } from '../types/fish';
import { fetchAccountStatus, getStoredApiKey, setStoredApiKey } from '../lib/api';

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  hasEnvKey: boolean;
  accountStatus: AccountStatusResponse | null;
  onStatusUpdated: (status: AccountStatusResponse | null) => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  open,
  onClose,
  hasEnvKey,
  accountStatus,
  onStatusUpdated,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setApiKeyInput(getStoredApiKey());
      setError(null);
      setSuccessMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSaveAndTest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTesting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const trimmed = apiKeyInput.trim();
      setStoredApiKey(trimmed);
      const status = await fetchAccountStatus(trimmed);
      onStatusUpdated(status);
      setSuccessMsg('连接成功！API Key 有效。');
    } catch (err) {
      onStatusUpdated(null);
      setError(err instanceof Error ? err.message : '连接验证失败');
    } finally {
      setTesting(false);
    }
  };

  const handleClearKey = () => {
    setApiKeyInput('');
    setStoredApiKey('');
    setError(null);
    setSuccessMsg(hasEnvKey ? '已清除浏览器本地 Key，将回退使用服务端 .env 中的 FISH_API_KEY。' : '已清除浏览器本地 Key。');
    if (!hasEnvKey) {
      onStatusUpdated(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Fish Audio API 设置与账户状态
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                支持页面输入或后端 .env 环境变量配置
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Env key hint */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              服务端 <code className="font-mono text-cyan-600 dark:text-cyan-400">.env</code> 密钥状态：
            </span>
            <span
              className={`font-medium ${
                hasEnvKey ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
              }`}
            >
              {hasEnvKey ? '已配置 FISH_API_KEY' : '未配置（可在下方输入）'}
            </span>
          </div>

          {/* Form */}
          <form onSubmit={handleSaveAndTest} className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                浏览器 API Key（留空则使用服务端 .env）
              </label>
              <a
                href="https://fish.audio/app/api-keys/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                前往获取 API Key
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="输入你的 Fish Audio API Key (sk-fish-... 或 classic key)"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={testing}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
              >
                {testing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>保存并测试连接</span>
              </button>
              {apiKeyInput && (
                <button
                  type="button"
                  onClick={handleClearKey}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm"
                  title="清除本地保存的 Key"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Account details card */}
          {accountStatus?.connected && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>当前凭证与余额详情</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/50">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">密钥名称 / 类型</div>
                  <div className="text-sm font-medium mt-0.5 truncate">
                    {accountStatus.apiKeyInfo.name || '未命名密钥'}{' '}
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                      {accountStatus.apiKeyInfo.key_type}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                    {accountStatus.apiKeyInfo.masked_key}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/50">
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Wallet className="w-3 h-3" />
                    <span>API 可用余额</span>
                  </div>
                  {accountStatus.credit ? (
                    <>
                      <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                        ${Number(accountStatus.credit.available_credit ?? accountStatus.credit.credit ?? 0).toFixed(4)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        状态：{accountStatus.credit.balance_status || 'normal'}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400 mt-1">
                      {accountStatus.creditError || '无计费读取权限 (billing:read)'}
                    </div>
                  )}
                </div>
              </div>

              {accountStatus.apiKeyInfo.spend_limit_usd && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/50 text-xs flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    密钥消费限额 ({accountStatus.apiKeyInfo.spend_limit_reset || 'limit'})
                  </span>
                  <span className="font-mono font-medium">
                    已用 ${accountStatus.apiKeyInfo.spend_current_usd || '0'} / ${accountStatus.apiKeyInfo.spend_limit_usd}
                  </span>
                </div>
              )}

              {accountStatus.apiKeyInfo.effective_scopes && accountStatus.apiKeyInfo.effective_scopes.length > 0 && (
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                    已授权 Scopes
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {accountStatus.apiKeyInfo.effective_scopes.map((scope) => (
                      <span
                        key={scope}
                        className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {scope}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
