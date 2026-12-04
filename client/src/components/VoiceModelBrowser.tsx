import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Info,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ModelEntity, SelectedVoice } from '../types/fish';
import { deleteVoiceModel, fetchModelById, fetchModels } from '../lib/api';
import { CreateModelModal } from './CreateModelModal';

interface VoiceModelBrowserProps {
  selectedVoiceId?: string;
  targetSpeakerIndex?: number | null;
  favorites: SelectedVoice[];
  onToggleFavorite: (voice: SelectedVoice) => void;
  onUseVoice: (voice: SelectedVoice) => void;
  onCancelTargetSpeaker: () => void;
  onOpenApiModal: () => void;
}

type LibraryScope = 'public' | 'licensed' | 'self' | 'favorites';

const LANG_FILTERS = [
  { value: '', label: '全部语言' },
  { value: 'zh', label: '中文 (zh)' },
  { value: 'en', label: '英语 (en)' },
  { value: 'ja', label: '日语 (ja)' },
  { value: 'ko', label: '韩语 (ko)' },
  { value: 'fr', label: '法语 (fr)' },
  { value: 'de', label: '德语 (de)' },
  { value: 'es', label: '西语 (es)' },
];

export const VoiceModelBrowser: React.FC<VoiceModelBrowserProps> = ({
  selectedVoiceId,
  targetSpeakerIndex,
  favorites,
  onToggleFavorite,
  onUseVoice,
  onCancelTargetSpeaker,
  onOpenApiModal,
}) => {
  const [scope, setScope] = useState<LibraryScope>('public');
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [tag, setTag] = useState('');
  const [sortBy, setSortBy] = useState<'score' | 'task_count' | 'created_at'>('score');
  const [page, setPage] = useState(1);
  const pageSize = 18;

  const [models, setModels] = useState<ModelEntity[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Direct ID lookup
  const [lookupId, setLookupId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  // Detail modal
  const [detailModel, setDetailModel] = useState<ModelEntity | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);

  // Inline sample audio player
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingSampleUrl, setPlayingSampleUrl] = useState<string | null>(null);

  const loadModels = useCallback(async () => {
    if (scope === 'favorites') return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchModels({
        page_size: pageSize,
        page_number: page,
        title: search.trim() || undefined,
        language: language || undefined,
        tag: tag.trim() || undefined,
        self: scope === 'self',
        licensed: scope === 'licensed',
        sort_by: sortBy,
      });
      setModels(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '加载声音模型失败';
      setError(msg);
      if (msg.includes('API Key') || msg.includes('401')) {
        onOpenApiModal();
      }
    } finally {
      setLoading(false);
    }
  }, [scope, page, search, language, tag, sortBy, onOpenApiModal]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const togglePlaySample = (url?: string) => {
    if (!url) return;
    if (playingSampleUrl === url && audioRef.current) {
      audioRef.current.pause();
      setPlayingSampleUrl(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingSampleUrl(url);
    audio.onended = () => setPlayingSampleUrl(null);
    audio.onerror = () => setPlayingSampleUrl(null);
    audio.play().catch(() => setPlayingSampleUrl(null));
  };

  const handleLookupById = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    setLookingUp(true);
    setError(null);
    try {
      const m = await fetchModelById(lookupId.trim());
      setDetailModel(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : '未找到该 Model ID');
    } finally {
      setLookingUp(false);
    }
  };

  const handleDeleteModel = async (m: ModelEntity) => {
    if (!window.confirm(`确定要永久删除你的声音模型「${m.title}」吗？此操作不可撤销。`)) return;
    try {
      await deleteVoiceModel(m._id);
      setModels((prev) => prev.filter((item) => item._id !== m._id));
      if (detailModel?._id === m._id) setDetailModel(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除模型失败');
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard?.writeText(id).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isFavorite = (id: string) => favorites.some((f) => f.id === id);

  const toSelectedVoice = (m: ModelEntity): SelectedVoice => ({
    id: m._id,
    title: m.title,
    cover_image: m.cover_image,
    author: m.author?.nickname,
    languages: m.languages,
  });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {/* Banner if picking for a multi-speaker slot */}
      {targetSpeakerIndex !== null && targetSpeakerIndex !== undefined && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800 text-xs text-cyan-800 dark:text-cyan-200">
          <span>
            正在为多角色对话中的 <b>speaker:{targetSpeakerIndex}</b> 挑选音色，点击任意模型卡片上的「选用」即可自动填入。
          </span>
          <button
            type="button"
            onClick={onCancelTargetSpeaker}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-700 hover:bg-cyan-100"
          >
            取消
          </button>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Scope pills */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            {(
              [
                { id: 'public', label: '发现热门模型' },
                { id: 'licensed', label: '官方授权 (Licensed)' },
                { id: 'self', label: '我的克隆模型' },
                { id: 'favorites', label: `本地收藏 (${favorites.length})` },
              ] as { id: LibraryScope; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  scope === tab.id
                    ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-sm shadow-cyan-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>克隆新声音模型</span>
          </button>
        </div>

        {/* Search & Filters */}
        {scope !== 'favorites' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="搜索声音名称、描述或标签..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {LANG_FILTERS.map((l) => (
                  <option key={l.value || 'all'} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <input
                type="text"
                value={tag}
                onChange={(e) => {
                  setTag(e.target.value);
                  setPage(1);
                }}
                placeholder="按 Tag 筛选 (如 anime)"
                className="w-full px-3 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'score' | 'task_count' | 'created_at');
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="score">排序：综合推荐 (score)</option>
                <option value="task_count">排序：使用次数 (task_count)</option>
                <option value="created_at">排序：最新创建 (created_at)</option>
              </select>
            </div>

            <form onSubmit={handleLookupById} className="lg:col-span-2 flex gap-1.5">
              <input
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="精确查 Model ID"
                className="w-full min-w-0 px-2.5 py-2 rounded-xl text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={lookingUp || !lookupId.trim()}
                className="px-2.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-cyan-600 text-white text-xs shrink-0 disabled:opacity-40"
              >
                {lookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '查'}
              </button>
            </form>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Favorites View */}
      {scope === 'favorites' ? (
        favorites.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-400">
            还没有收藏任何声音模型。在模型卡片右上角点击星标即可收藏，方便在 TTS 工作台一键切换。
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3"
              >
                {fav.cover_image ? (
                  <img
                    src={fav.cover_image}
                    alt={fav.title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-cyan-500/15 text-cyan-600 flex items-center justify-center shrink-0">
                    <Mic className="w-5 h-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{fav.title}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{fav.id}</div>
                  {fav.author && (
                    <div className="text-[11px] text-slate-500 truncate">by {fav.author}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(fav)}
                    className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    title="取消收藏"
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseVoice(fav)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium"
                  >
                    选用
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : loading ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-cyan-500" />
          <span className="text-xs">正在从 Fish Audio 获取声音模型列表...</span>
        </div>
      ) : models.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-400">
          没有找到匹配的声音模型。尝试更换关键词、语言或点击右上角「克隆新声音模型」。
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {models.map((m) => {
              const sampleUrl = m.samples?.[0]?.audio;
              const isPlaying = Boolean(sampleUrl && playingSampleUrl === sampleUrl);
              const isSelected = selectedVoiceId === m._id;
              const fav = isFavorite(m._id);

              return (
                <div
                  key={m._id}
                  className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3 transition-all hover:shadow-md ${
                    isSelected
                      ? 'border-cyan-500 ring-2 ring-cyan-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-3">
                      {/* Cover + Play sample overlay */}
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 group">
                        {m.cover_image ? (
                          <img
                            src={m.cover_image}
                            alt={m.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-cyan-500">
                            <Mic className="w-5 h-5" />
                          </div>
                        )}
                        {sampleUrl && (
                          <button
                            type="button"
                            onClick={() => togglePlaySample(sampleUrl)}
                            className={`absolute inset-0 flex items-center justify-center bg-slate-950/50 text-white transition-opacity ${
                              isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                            title="试听官方样例"
                          >
                            {isPlaying ? (
                              <Pause className="w-5 h-5 fill-current" />
                            ) : (
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {m.title}
                          </h3>
                          {m.licensed && (
                            <span title="官方授权声音">
                              <ShieldCheck className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span className="truncate">{m.author?.nickname || 'Unknown'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Heart className="w-3 h-3 text-rose-400" />
                            {m.like_count}
                          </span>
                          <span>·</span>
                          <span>{m.task_count.toLocaleString()} 次使用</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleFavorite(toSelectedVoice(m))}
                        className={`p-1 rounded-lg transition-colors ${
                          fav
                            ? 'text-amber-500'
                            : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                        }`}
                        title={fav ? '取消收藏' : '收藏到本地常用'}
                      >
                        <Star className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {m.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {m.description}
                      </p>
                    )}

                    {/* Languages & Tags */}
                    <div className="flex flex-wrap gap-1">
                      {(m.languages || []).slice(0, 3).map((lang) => (
                        <span
                          key={lang}
                          className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
                        >
                          {lang}
                        </span>
                      ))}
                      {(m.tags || []).slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-1">
                      {sampleUrl && (
                        <button
                          type="button"
                          onClick={() => togglePlaySample(sampleUrl)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                            isPlaying
                              ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-600'
                          }`}
                        >
                          {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{isPlaying ? '停止' : '试听'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailModel(m)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="查看模型详情与全部样例"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyId(m._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="复制 Model ID"
                      >
                        {copiedId === m._id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {scope === 'self' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteModel(m)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="删除我的模型"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onUseVoice(toSelectedVoice(m))}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isSelected ? '已选用' : '选用此声音'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
            <span>
              共 {total.toLocaleString()} 个声音模型 · 第 {page} / {totalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 hover:border-cyan-500"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>上一页</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 hover:border-cyan-500"
              >
                <span>下一页</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Model Detail Modal */}
      {detailModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold truncate">{detailModel.title}</h3>
              <button
                onClick={() => setDetailModel(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="flex items-center gap-3">
                {detailModel.cover_image && (
                  <img
                    src={detailModel.cover_image}
                    alt={detailModel.title}
                    className="w-16 h-16 rounded-xl object-cover"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <div className="font-mono text-slate-500 break-all">ID: {detailModel._id}</div>
                  <div>
                    作者：<b>{detailModel.author?.nickname}</b> · 状态：
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      {detailModel.state}
                    </span>{' '}
                    · 可见性：{detailModel.visibility}
                  </div>
                  <div className="text-slate-400">
                    点赞 {detailModel.like_count} · 收藏 {detailModel.mark_count} · 调用{' '}
                    {detailModel.task_count.toLocaleString()}
                  </div>
                </div>
              </div>

              {detailModel.description && (
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {detailModel.description}
                </p>
              )}

              {detailModel.samples && detailModel.samples.length > 0 && (
                <div className="space-y-2">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">
                    试听样例 ({detailModel.samples.length})
                  </div>
                  {detailModel.samples.map((s, idx) => (
                    <div
                      key={s.task_id || idx}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="text-slate-600 dark:text-slate-300">{s.text || s.title}</div>
                      {s.audio && <audio controls src={s.audio} className="w-full h-8" />}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleCopyId(detailModel._id)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  复制 ID
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUseVoice(toSelectedVoice(detailModel));
                    setDetailModel(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium"
                >
                  立即选用此声音
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Voice Model Modal */}
      <CreateModelModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          setScope('self');
          setPage(1);
          setModels((prev) => [created, ...prev]);
        }}
      />
    </div>
  );
};
