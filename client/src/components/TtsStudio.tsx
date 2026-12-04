import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  History,
  Library,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Star,
  Subtitles,
  Trash2,
  Upload,
  User,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AudioFormat,
  HistoryItem,
  LatencyMode,
  PronunciationItem,
  SelectedVoice,
  TtsModelId,
  ZeroShotClip,
} from '../types/fish';
import {
  LANGUAGE_OPTIONS,
  SAMPLE_RATES_BY_FORMAT,
  SAMPLE_SCRIPTS,
  TTS_MODELS,
  getModelInfo,
} from '../data/emotionTags';
import {
  clearAllHistory,
  deleteHistory,
  fetchHistory,
  generateTts,
  transcribeAudio,
} from '../lib/api';
import { formatBytes } from '../lib/audioUtils';
import { EmotionPalette } from './EmotionPalette';
import { WaveformPlayer } from './WaveformPlayer';
import { PronunciationEditor } from './PronunciationEditor';
import { AudioRecorderButton } from './AudioRecorderButton';
import {
  MultiSpeakerEditor,
  compileMultiSpeakerText,
  type DialogueTurn,
  type SpeakerSlot,
} from './MultiSpeakerEditor';

interface TtsStudioProps {
  selectedVoice: SelectedVoice | null;
  onSelectVoice: (voice: SelectedVoice | null) => void;
  savedVoices: SelectedVoice[];
  onOpenVoiceLibrary: (targetSpeakerIdx?: number) => void;
  incomingText?: { id: number; text: string } | null;
  incomingZeroShot?: { id: number; clip: ZeroShotClip } | null;
  incomingSpeakerVoice?: { id: number; speakerIndex: number; voice: SelectedVoice } | null;
  onOpenApiModal: () => void;
}

export const TtsStudio: React.FC<TtsStudioProps> = ({
  selectedVoice,
  onSelectVoice,
  savedVoices,
  onOpenVoiceLibrary,
  incomingText,
  incomingZeroShot,
  incomingSpeakerVoice,
  onOpenApiModal,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Script mode & content
  const [scriptMode, setScriptMode] = useState<'single' | 'multi'>('single');
  const [text, setText] = useState<string>(SAMPLE_SCRIPTS[0].text);

  // Multi-speaker state
  const [speakers, setSpeakers] = useState<SpeakerSlot[]>([
    { id: 'spk-0', name: '角色 A', referenceId: '', voiceTitle: '' },
    { id: 'spk-1', name: '角色 B', referenceId: '', voiceTitle: '' },
  ]);
  const [turns, setTurns] = useState<DialogueTurn[]>([
    { id: 't-1', speakerIndex: 0, emotion: 'curious', text: '你听说 Fish Audio 的 S3 Pro 和 Drama 3 模型了吗？' },
    { id: 't-2', speakerIndex: 1, emotion: 'excited', text: '当然！现在连局部耳语和情绪切换都可以一句话搞定！' },
  ]);

  // Voice source (single mode)
  const [voiceSource, setVoiceSource] = useState<'model' | 'zero-shot' | 'default'>('model');
  const [manualRefId, setManualRefId] = useState('');
  const [zeroShotClips, setZeroShotClips] = useState<ZeroShotClip[]>([]);
  const [transcribingClipId, setTranscribingClipId] = useState<string | null>(null);

  // Model & core TTS params
  const [model, setModel] = useState<TtsModelId>('s3-pro');
  const [format, setFormat] = useState<AudioFormat>('mp3');
  const [sampleRate, setSampleRate] = useState<string>('');
  const [mp3Bitrate, setMp3Bitrate] = useState<number>(128);
  const [opusBitrate, setOpusBitrate] = useState<number>(-1000);
  const [latency, setLatency] = useState<LatencyMode>('balanced');
  const [language, setLanguage] = useState<string>('auto');
  const [normalize, setNormalize] = useState<boolean>(true);
  const [withTimestamps, setWithTimestamps] = useState<boolean>(false);

  // Prosody
  const [speed, setSpeed] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(0);
  const [normalizeLoudness, setNormalizeLoudness] = useState<boolean>(true);

  // Advanced sampling & dictionary
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [temperature, setTemperature] = useState<number>(0.7);
  const [topP, setTopP] = useState<number>(0.7);
  const [repetitionPenalty, setRepetitionPenalty] = useState<number>(1.2);
  const [chunkLength, setChunkLength] = useState<number>(300);
  const [minChunkLength, setMinChunkLength] = useState<number>(50);
  const [maxNewTokens, setMaxNewTokens] = useState<number>(1024);
  const [conditionOnPrev, setConditionOnPrev] = useState<boolean>(true);
  const [earlyStopThreshold, setEarlyStopThreshold] = useState<number>(1.0);
  const [qualityGuard, setQualityGuard] = useState<boolean>(false);
  const [pronunciationItems, setPronunciationItems] = useState<PronunciationItem[]>([]);

  // Synthesis & history state
  const [generating, setGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeItem, setActiveItem] = useState<HistoryItem | null>(null);
  const [shouldAutoPlay, setShouldAutoPlay] = useState<boolean>(false);

  const modelInfo = getModelInfo(model);

  // Load persisted history on mount
  useEffect(() => {
    fetchHistory()
      .then((res) => {
        setHistory(res.items || []);
        if (res.items?.length > 0 && !activeItem) {
          setActiveItem(res.items[0]);
        }
      })
      .catch(() => {});
  }, []);

  // Sync manualRefId when a voice is chosen from library
  useEffect(() => {
    if (selectedVoice) {
      setManualRefId(selectedVoice.id);
      setVoiceSource('model');
    }
  }, [selectedVoice]);

  // Handle incoming text from ASR tab
  useEffect(() => {
    if (incomingText?.text) {
      setScriptMode('single');
      setText(incomingText.text);
    }
  }, [incomingText]);

  // Handle incoming zero-shot voice from Voice Design tab
  useEffect(() => {
    if (incomingZeroShot?.clip) {
      setScriptMode('single');
      setVoiceSource('zero-shot');
      setZeroShotClips([incomingZeroShot.clip]);
    }
  }, [incomingZeroShot]);

  // Handle incoming speaker voice pick for multi-speaker
  useEffect(() => {
    if (incomingSpeakerVoice) {
      const { speakerIndex, voice } = incomingSpeakerVoice;
      setScriptMode('multi');
      setSpeakers((prev) =>
        prev.map((s, idx) =>
          idx === speakerIndex ? { ...s, referenceId: voice.id, voiceTitle: voice.title } : s
        )
      );
    }
  }, [incomingSpeakerVoice]);

  // Guard unsupported options when model/format changes
  useEffect(() => {
    if (!modelInfo.supportsLowLatency && latency === 'low') {
      setLatency('balanced');
    }
    if (!modelInfo.supportsMultiSpeaker && scriptMode === 'multi') {
      setScriptMode('single');
    }
  }, [model, modelInfo, latency, scriptMode]);

  useEffect(() => {
    const validRates = SAMPLE_RATES_BY_FORMAT[format].map((r) => r.value);
    if (!validRates.includes(sampleRate)) {
      setSampleRate('');
    }
  }, [format, sampleRate]);

  // Insert tag at cursor
  const handleInsertText = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + snippet + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  // Wrap selected text in paired tag
  const handleWrapSelection = (openTag: string, closeTag: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => `${prev}${openTag}${placeholder}${closeTag}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const selected = text.slice(start, end) || placeholder;
    const wrapped = `${openTag}${selected}${closeTag}`;
    const next = text.slice(0, start) + wrapped + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    });
  };

  // Convert (tag) <-> [tag] to match active model
  const handleConvertSyntax = () => {
    if (model === 's1') {
      setText((prev) => prev.replace(/\[([^\[\]]+)\]/g, '($1)'));
    } else {
      setText((prev) => prev.replace(/\(([^()]+)\)/g, '[$1]'));
    }
  };

  const handleAddZeroShotFile = (file: File) => {
    const previewUrl = URL.createObjectURL(file);
    setZeroShotClips((prev) => [
      ...prev,
      {
        id: `zs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        file,
        previewUrl,
        text: '',
      },
    ]);
  };

  const handleAutoTranscribeClip = async (clip: ZeroShotClip) => {
    if (!clip.file) return;
    setTranscribingClipId(clip.id);
    try {
      const form = new FormData();
      form.append('audio', clip.file, clip.name);
      form.append('model', 'transcribe-2-pro');
      form.append('ignore_timestamps', 'true');
      form.append('tag_audio_events', 'false');
      form.append('diarize', 'false');
      const res = await transcribeAudio(form);
      setZeroShotClips((prev) =>
        prev.map((c) => (c.id === clip.id ? { ...c, text: res.text || '' } : c))
      );
    } catch (err) {
      setError(err instanceof Error ? `自动识别失败：${err.message}` : '自动识别失败');
    } finally {
      setTranscribingClipId(null);
    }
  };

  const effectiveText = useMemo(() => {
    return scriptMode === 'multi' ? compileMultiSpeakerText(turns) : text;
  }, [scriptMode, turns, text]);

  const utf8Bytes = useMemo(() => new TextEncoder().encode(effectiveText).length, [effectiveText]);

  const handleGenerate = async () => {
    if (!effectiveText.trim()) {
      setError('请输入要合成的文本内容');
      return;
    }

    if (scriptMode === 'single' && voiceSource === 'zero-shot' && zeroShotClips.length === 0) {
      setError('零样本克隆模式下请至少上传或录制 1 段参考音频');
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      let referenceId: string | string[] | null = null;
      let voiceName = '默认随机音色';

      if (scriptMode === 'multi') {
        const ids = speakers.map((s) => s.referenceId.trim()).filter(Boolean);
        if (ids.length > 0) {
          referenceId = ids;
          voiceName = speakers.map((s) => s.voiceTitle || s.name).join(' + ');
        } else {
          voiceName = `多角色对话 (${speakers.length}人)`;
        }
      } else if (voiceSource === 'model') {
        const ref = manualRefId.trim();
        if (ref) {
          referenceId = ref;
          voiceName =
            selectedVoice && selectedVoice.id === ref
              ? selectedVoice.title
              : `模型 ${ref.slice(0, 8)}…`;
        }
      } else if (voiceSource === 'zero-shot') {
        voiceName = `零样本克隆 (${zeroShotClips[0]?.name || '参考音频'})`;
      }

      const result = await generateTts({
        text: effectiveText,
        model,
        format,
        sample_rate: sampleRate ? Number(sampleRate) : null,
        mp3_bitrate: mp3Bitrate,
        opus_bitrate: opusBitrate,
        latency,
        language,
        normalize,
        prosody: {
          speed,
          volume,
          normalize_loudness: normalizeLoudness,
        },
        temperature,
        top_p: topP,
        repetition_penalty: repetitionPenalty,
        chunk_length: chunkLength,
        min_chunk_length: minChunkLength,
        max_new_tokens: maxNewTokens,
        condition_on_previous_chunks: conditionOnPrev,
        early_stop_threshold: earlyStopThreshold,
        features: qualityGuard ? ['quality-guard'] : [],
        pronunciation_items: pronunciationItems,
        reference_id: referenceId,
        voice_name: voiceName,
        with_timestamps: withTimestamps,
        zeroShotClips: scriptMode === 'single' && voiceSource === 'zero-shot' ? zeroShotClips : [],
      });

      setShouldAutoPlay(true);
      setActiveItem(result);
      setHistory((prev) => [result, ...prev.filter((it) => it.id !== result.id)]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '音频生成失败';
      setError(msg);
      if (msg.includes('API Key') || msg.includes('401')) {
        onOpenApiModal();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadFromHistory = (item: HistoryItem) => {
    setScriptMode('single');
    setText(item.meta.text);
    setModel(item.meta.model);
    setFormat(item.meta.format);
    setLatency(item.meta.latency);
    setLanguage(item.meta.language || 'auto');
    if (item.meta.prosody) {
      setSpeed(item.meta.prosody.speed ?? 1);
      setVolume(item.meta.prosody.volume ?? 0);
      setNormalizeLoudness(item.meta.prosody.normalize_loudness ?? true);
    }
    if (typeof item.meta.reference_id === 'string' && item.meta.reference_id) {
      setVoiceSource('model');
      setManualRefId(item.meta.reference_id);
      onSelectVoice({ id: item.meta.reference_id, title: item.meta.voiceName });
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteHistory(id);
      setHistory((prev) => {
        const next = prev.filter((it) => it.id !== id);
        if (activeItem?.id === id) {
          setActiveItem(next[0] || null);
        }
        return next;
      });
    } catch {
      // ignore
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('确定要清空全部本地生成历史与音频文件吗？')) return;
    try {
      await clearAllHistory();
      setHistory([]);
      setActiveItem(null);
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Main Workbench (8 cols) */}
      <div className="lg:col-span-8 space-y-4">
        {/* Top Mode Bar + Sample Scripts */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setScriptMode('single')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                scriptMode === 'single'
                  ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>单人语音合成</span>
            </button>
            <button
              type="button"
              disabled={!modelInfo.supportsMultiSpeaker}
              onClick={() => setScriptMode('multi')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-40 ${
                scriptMode === 'multi'
                  ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
              title={
                modelInfo.supportsMultiSpeaker
                  ? '多角色对话剧本模式 (s3-pro / drama-3 / s2)'
                  : '当前模型 S1 不支持多角色对话'
              }
            >
              <Users className="w-3.5 h-3.5" />
              <span>多角色对话剧本</span>
            </button>
          </div>

          {scriptMode === 'single' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">示例脚本：</span>
              {SAMPLE_SCRIPTS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setText(s.text)}
                  className="px-2 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-cyan-500 text-slate-600 dark:text-slate-300 transition-colors"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Script Input Area */}
        {scriptMode === 'single' ? (
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden focus-within:ring-2 focus-within:ring-cyan-500/30 focus-within:border-cyan-500 transition-all">
              <textarea
                ref={textareaRef}
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleGenerate();
                  }
                }}
                placeholder="输入要转换成语音的文本… 支持使用下方标签面板一键插入 [情绪]、[音效]、[停顿] 或 <whisper>局部范围标签</whisper>（按 Ctrl+Enter 快速合成）"
                className="w-full p-4 bg-transparent text-sm sm:text-base leading-relaxed focus:outline-none resize-y min-h-[160px]"
              />
              <div className="px-4 py-2 bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3 font-mono">
                  <span>{text.length} 字符</span>
                  <span>{utf8Bytes} UTF-8 bytes</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-slate-400">Ctrl + Enter 快速合成</span>
                  {text && (
                    <button
                      type="button"
                      onClick={() => setText('')}
                      className="text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      清空文本
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Emotion / Tone / Effects Palette */}
            <EmotionPalette
              model={model}
              onInsertText={handleInsertText}
              onWrapSelection={handleWrapSelection}
              onConvertSyntax={handleConvertSyntax}
            />
          </div>
        ) : (
          <MultiSpeakerEditor
            speakers={speakers}
            turns={turns}
            savedVoices={savedVoices}
            onSpeakersChange={setSpeakers}
            onTurnsChange={setTurns}
            onPickVoiceFromLibrary={(idx) => onOpenVoiceLibrary(idx)}
          />
        )}

        {/* Error banner */}
        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{error}</div>
            <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Waveform Player */}
        {activeItem && <WaveformPlayer item={activeItem} autoPlay={shouldAutoPlay} />}

        {/* Generation History */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <History className="w-4 h-4 text-cyan-500" />
              <span>本地生成历史 ({history.length})</span>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-[11px] text-slate-400 hover:text-rose-500 transition-colors"
              >
                清空全部
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              暂无生成记录。在上方输入文本并点击「生成语音」后，音频将自动保存在本地历史中，随时可回放或下载。
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-80 overflow-y-auto">
              {history.map((item) => {
                const isActive = activeItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setShouldAutoPlay(false);
                      setActiveItem(item);
                    }}
                    className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-cyan-50/70 dark:bg-cyan-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShouldAutoPlay(true);
                        setActiveItem(item);
                      }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-cyan-500 hover:text-white'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {item.meta.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span className="font-mono text-cyan-600 dark:text-cyan-400">
                          {item.meta.model}
                        </span>
                        <span>·</span>
                        <span className="truncate max-w-[140px]">{item.meta.voiceName}</span>
                        <span>·</span>
                        <span className="uppercase font-mono">{item.format}</span>
                        <span>·</span>
                        <span>{formatBytes(item.sizeBytes)}</span>
                        {item.segments && item.segments.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                            <Subtitles className="w-3 h-3" /> 含时间戳
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadFromHistory(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="回填此记录的文本与参数"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={item.downloadUrl}
                        download
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="下载音频"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="删除记录"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Configuration Sidebar (4 cols) */}
      <div className="lg:col-span-4 space-y-4">
        {/* Generate CTA Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-sm">
          {/* Primary Generate Button */}
          <button
            type="button"
            disabled={generating || !effectiveText.trim()}
            onClick={handleGenerate}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white font-semibold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{withTimestamps ? '正在流式合成与对齐时间戳...' : '正在合成语音...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>生成语音</span>
              </>
            )}
          </button>

          {/* Timestamps toggle */}
          <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 cursor-pointer">
            <div className="flex items-center gap-2">
              <Subtitles className="w-4 h-4 text-cyan-500 shrink-0" />
              <div>
                <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                  生成词级时间戳与字幕
                </div>
                <div className="text-[10px] text-slate-400">
                  调用 /v1/tts/stream/with-timestamp，支持导出 SRT/VTT
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={withTimestamps}
              onChange={(e) => setWithTimestamps(e.target.checked)}
              className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500"
            />
          </label>

          {/* 1. Model Backend Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span>TTS 推理模型 (model header)</span>
              <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400">
                {modelInfo.badge}
              </span>
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value as TtsModelId)}
              className="w-full px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            >
              {TTS_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id}) — {m.badge}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {modelInfo.description}
            </p>
          </div>

          {/* 2. Voice Source (Single Speaker Mode) */}
          {scriptMode === 'single' && (
            <div className="space-y-2.5 pt-3 border-t border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                音色来源
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setVoiceSource('model')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    voiceSource === 'model'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  声音模型
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceSource('zero-shot')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    voiceSource === 'zero-shot'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  零样本克隆
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceSource('default')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    voiceSource === 'default'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  默认音色
                </button>
              </div>

              {voiceSource === 'model' && (
                <div className="space-y-2">
                  {selectedVoice && selectedVoice.id === manualRefId && (
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/80 dark:border-cyan-800/60">
                      {selectedVoice.cover_image ? (
                        <img
                          src={selectedVoice.cover_image}
                          alt={selectedVoice.title}
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-cyan-600/20 text-cyan-600 flex items-center justify-center shrink-0">
                          <Mic className="w-4 h-4" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{selectedVoice.title}</div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          {selectedVoice.id}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectVoice(null);
                          setManualRefId('');
                        }}
                        className="p-1 text-slate-400 hover:text-rose-500"
                        title="清除当前选中的声音"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={manualRefId}
                      onChange={(e) => setManualRefId(e.target.value)}
                      placeholder="输入 reference_id 或从声音库选择"
                      className="flex-1 px-2.5 py-2 rounded-xl text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={() => onOpenVoiceLibrary()}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 dark:bg-slate-800 hover:bg-cyan-600 text-white transition-colors shrink-0"
                    >
                      <Library className="w-3.5 h-3.5" />
                      <span>浏览声音库</span>
                    </button>
                  </div>

                  {savedVoices.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-500" />
                        <span>快捷切换（收藏/最近使用）：</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {savedVoices.slice(0, 6).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              onSelectVoice(v);
                              setManualRefId(v.id);
                            }}
                            className={`px-2 py-0.5 rounded-md text-[11px] border truncate max-w-[130px] transition-colors ${
                              manualRefId === v.id
                                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                            }`}
                          >
                            {v.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {voiceSource === 'zero-shot' && (
                <div className="space-y-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    通过 MessagePack 直接发送 10–30 秒清晰人声与对应字幕，无需训练即可即时复刻音色。
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>上传参考音频</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleAddZeroShotFile(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <AudioRecorderButton onRecorded={handleAddZeroShotFile} label="录制参考音" />
                  </div>

                  {zeroShotClips.map((clip) => (
                    <div
                      key={clip.id}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium truncate">{clip.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setZeroShotClips((prev) => prev.filter((c) => c.id !== clip.id))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <audio controls src={clip.previewUrl} className="w-full h-7" />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={clip.text}
                          onChange={(e) =>
                            setZeroShotClips((prev) =>
                              prev.map((c) =>
                                c.id === clip.id ? { ...c, text: e.target.value } : c
                              )
                            )
                          }
                          placeholder="输入参考音频的准确台词文本..."
                          className="flex-1 px-2 py-1 rounded text-xs border border-slate-200 dark:border-slate-700 bg-transparent"
                        />
                        {clip.file && (
                          <button
                            type="button"
                            disabled={transcribingClipId === clip.id}
                            onClick={() => handleAutoTranscribeClip(clip)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-slate-100 dark:bg-slate-800 hover:text-cyan-600 shrink-0"
                            title="调用 Fish Audio ASR 自动识别音频文本"
                          >
                            {transcribingClipId === clip.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Wand2 className="w-3 h-3" />
                            )}
                            <span>识别</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {voiceSource === 'default' && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
                  不指定 reference_id，由模型自动选择默认音色生成。如需稳定一致的角色声音，推荐从「声音模型库」挑选音色。
                </p>
              )}
            </div>
          )}

          {/* 3. Prosody (Speed & Volume) */}
          <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              韵律与语速控制 (Prosody)
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">语速 (speed)</span>
                <span className="font-mono font-medium text-cyan-600 dark:text-cyan-400">
                  {speed.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400">音量增益 (volume)</span>
                <span className="font-mono font-medium text-cyan-600 dark:text-cyan-400">
                  {volume > 0 ? `+${volume}` : volume} dB
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={20}
                step={1}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <span>响度均衡 (normalize_loudness)</span>
              <input
                type="checkbox"
                checked={normalizeLoudness}
                onChange={(e) => setNormalizeLoudness(e.target.checked)}
                className="rounded text-cyan-600"
              />
            </label>
          </div>

          {/* 4. Audio Format & Encoding */}
          <div className="space-y-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              音频格式与延迟模式
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">输出格式</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as AudioFormat)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="mp3">MP3 (通用推荐)</option>
                  <option value="wav">WAV (无损)</option>
                  <option value="opus">Opus (高压缩/流式)</option>
                  <option value="pcm">PCM (原始16-bit)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">采样率 (Hz)</label>
                <select
                  value={sampleRate}
                  onChange={(e) => setSampleRate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {SAMPLE_RATES_BY_FORMAT[format].map((r) => (
                    <option key={r.value || 'auto'} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {format === 'mp3' && (
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">MP3 比特率</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[64, 128, 192].map((br) => (
                    <button
                      key={br}
                      type="button"
                      onClick={() => setMp3Bitrate(br)}
                      className={`py-1 rounded-lg text-xs font-mono border transition-colors ${
                        mp3Bitrate === br
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {br} kbps
                    </button>
                  ))}
                </div>
              </div>
            )}

            {format === 'opus' && (
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Opus 比特率</label>
                <select
                  value={opusBitrate}
                  onChange={(e) => setOpusBitrate(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value={-1000}>自动 (-1000)</option>
                  <option value={24000}>24 kbps</option>
                  <option value={32000}>32 kbps</option>
                  <option value={48000}>48 kbps</option>
                  <option value={64000}>64 kbps</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">延迟/质量模式</label>
                <select
                  value={latency}
                  onChange={(e) => setLatency(e.target.value as LatencyMode)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="balanced">balanced (均衡)</option>
                  <option value="normal">normal (最高稳定性)</option>
                  <option value="low" disabled={!modelInfo.supportsLowLatency}>
                    low (极低延迟{!modelInfo.supportsLowLatency ? ' - 不支持' : ''})
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">语言提示 (标准化)</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <span>文本标准化 normalize（数字/日期自动转读音）</span>
              <input
                type="checkbox"
                checked={normalize}
                onChange={(e) => setNormalize(e.target.checked)}
                className="rounded text-cyan-600"
              />
            </label>
          </div>
        </div>

        {/* Collapsible Advanced Sampling + Pronunciation Dictionary */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-500" />
              <span>高级采样参数与发音词典</span>
              {pronunciationItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 text-[10px]">
                  {pronunciationItems.length} 词条
                </span>
              )}
            </span>
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showAdvanced && (
            <div className="px-4 pb-4 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-4">
              {modelInfo.autoManagesSampling && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-2 rounded-lg border border-slate-200/70 dark:border-slate-800 flex items-start gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-500" />
                  <span>
                    提示：{model} 的采样与分块参数默认由服务端自动托管，以下参数在 S2 / Drama 3 / S1 模型上效果最明显。
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-500">Temperature (表现力)</span>
                    <span className="font-mono">{temperature.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-500">Top-P (核采样)</span>
                    <span className="font-mono">{topP.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={topP}
                    onChange={(e) => setTopP(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-500">Repetition Penalty (重复惩罚)</span>
                    <span className="font-mono">{repetitionPenalty.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.9}
                    max={2.0}
                    step={0.05}
                    value={repetitionPenalty}
                    onChange={(e) => setRepetitionPenalty(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Chunk Length (100-300)
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={300}
                      value={chunkLength}
                      onChange={(e) => setChunkLength(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Min Chunk (0-100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={minChunkLength}
                      onChange={(e) => setMinChunkLength(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Max New Tokens</label>
                    <input
                      type="number"
                      min={128}
                      max={4096}
                      step={128}
                      value={maxNewTokens}
                      onChange={(e) => setMaxNewTokens(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Early Stop (0-1)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1}
                      step={0.1}
                      value={earlyStopThreshold}
                      onChange={(e) => setEarlyStopThreshold(Number(e.target.value))}
                      className="w-full px-2 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <span>上下文连贯 (condition_on_previous_chunks)</span>
                  <input
                    type="checkbox"
                    checked={conditionOnPrev}
                    onChange={(e) => setConditionOnPrev(e.target.checked)}
                    className="rounded text-cyan-600"
                  />
                </label>

                <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <span>启用质量守护特性 (quality-guard)</span>
                  <input
                    type="checkbox"
                    checked={qualityGuard}
                    onChange={(e) => setQualityGuard(e.target.checked)}
                    className="rounded text-cyan-600"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
                <PronunciationEditor
                  items={pronunciationItems}
                  onChange={setPronunciationItems}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
