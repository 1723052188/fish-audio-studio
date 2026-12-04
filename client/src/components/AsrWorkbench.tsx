import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileAudio,
  Loader2,
  Send,
  Subtitles,
  Upload,
  Users,
} from 'lucide-react';
import type { AsrResponse } from '../types/fish';
import { transcribeAudio } from '../lib/api';
import { buildSrt, buildVtt, formatTime, triggerBlobDownload } from '../lib/audioUtils';
import { AudioRecorderButton } from './AudioRecorderButton';

interface AsrWorkbenchProps {
  onSendTextToTts: (text: string) => void;
  onOpenApiModal: () => void;
}

export const AsrWorkbench: React.FC<AsrWorkbenchProps> = ({
  onSendTextToTts,
  onOpenApiModal,
}) => {
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  const [model, setModel] = useState<'transcribe-2-pro' | 'transcribe-1-pro' | 'transcribe-1'>(
    'transcribe-2-pro'
  );
  const [language, setLanguage] = useState('auto');
  const [withTimestamps, setWithTimestamps] = useState(true);
  const [tagAudioEvents, setTagAudioEvents] = useState(true);
  const [diarize, setDiarize] = useState<'auto' | 'true' | 'false'>('auto');
  const [numSpeakers, setNumSpeakers] = useState('');
  const [textFormat, setTextFormat] = useState<'written' | 'spoken'>('written');
  const [verbatim, setVerbatim] = useState(true);
  const [keyterms, setKeyterms] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AsrResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const isPro = model !== 'transcribe-1';
  const isV2 = model === 'transcribe-2-pro';

  const handleSelectFile = (f: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResult(null);
    setError(null);
  };

  const handleTranscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('请先上传或录制一段音频');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('audio', file, file.name);
      form.append('model', model);
      if (language !== 'auto') form.append('language', language);
      form.append('ignore_timestamps', withTimestamps ? 'false' : 'true');

      if (isPro) {
        form.append('tag_audio_events', String(tagAudioEvents));
        form.append('diarize', diarize);
        if (diarize !== 'false' && numSpeakers.trim()) {
          form.append('num_speakers', numSpeakers.trim());
        }
      }
      if (isV2) {
        form.append('text_format', textFormat);
        form.append('verbatim', String(verbatim));
        if (keyterms.trim()) form.append('keyterms', keyterms.trim());
      }

      const res = await transcribeAudio(form);
      setResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '语音识别失败';
      setError(msg);
      if (msg.includes('API Key') || msg.includes('401')) {
        onOpenApiModal();
      }
    } finally {
      setLoading(false);
    }
  };

  const seekAudio = (sec: number) => {
    if (!audioElRef.current) return;
    audioElRef.current.currentTime = Math.max(0, sec);
    audioElRef.current.play().catch(() => {});
  };

  const handleCopyText = () => {
    if (!result?.text) return;
    navigator.clipboard?.writeText(result.text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Config & Upload */}
      <form
        onSubmit={handleTranscribe}
        className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
      >
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <FileAudio className="w-4 h-4 text-cyan-500" />
            <span>语音转文本工作台 (POST /v1/asr)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            支持说话人分离、情绪/音效事件标注与词级时间戳，转写后可一键发送到 TTS 换声重配！
          </p>
        </div>

        {/* Upload / Record */}
        <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>选择音频文件</span>
              <input
                type="file"
                accept="audio/*,video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            <AudioRecorderButton onRecorded={handleSelectFile} label="麦克风录音转写" />
          </div>

          {file ? (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                已选择：{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </div>
              <audio ref={audioElRef} controls src={previewUrl} className="w-full h-9" />
            </div>
          ) : (
            <p className="text-[11px] text-slate-400">
              支持 WAV, MP3, M4A/MP4, FLAC, OGG/Opus, WebM, MOV（Pro 模型最长支持 60 分钟）。
            </p>
          )}
        </div>

        {/* Model & Language */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">识别模型 (model header)</label>
            <select
              value={model}
              onChange={(e) =>
                setModel(e.target.value as 'transcribe-2-pro' | 'transcribe-1-pro' | 'transcribe-1')
              }
              className="w-full px-2.5 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="transcribe-2-pro">transcribe-2-pro (最新推荐)</option>
              <option value="transcribe-1-pro">transcribe-1-pro</option>
              <option value="transcribe-1">transcribe-1 (旧版)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">语言提示 (language)</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="auto">自动检测 (Auto)</option>
              <option value="zh">中文 (zh)</option>
              <option value="en">English (en)</option>
              <option value="ja">日本語 (ja)</option>
              <option value="ko">한국어 (ko)</option>
              <option value="es">Español (es)</option>
              <option value="fr">Français (fr)</option>
              <option value="de">Deutsch (de)</option>
            </select>
          </div>
        </div>

        {/* Options */}
        <div className="space-y-2.5 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span>返回词级时间戳与说话人分段</span>
            <input
              type="checkbox"
              checked={withTimestamps}
              onChange={(e) => setWithTimestamps(e.target.checked)}
              className="rounded text-cyan-600"
            />
          </label>

          {isPro && (
            <>
              <label className="flex items-center justify-between cursor-pointer">
                <span>保留情绪与声音事件标签 (如 [laughter])</span>
                <input
                  type="checkbox"
                  checked={tagAudioEvents}
                  onChange={(e) => setTagAudioEvents(e.target.checked)}
                  className="rounded text-cyan-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">说话人分离 (diarize)</label>
                  <select
                    value={diarize}
                    onChange={(e) => setDiarize(e.target.value as 'auto' | 'true' | 'false')}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="auto">auto (自动判断)</option>
                    <option value="true">true (强制分离)</option>
                    <option value="false">false (关闭)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    指定说话人数 (可选)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    disabled={diarize === 'false'}
                    value={numSpeakers}
                    onChange={(e) => setNumSpeakers(e.target.value)}
                    placeholder="自动"
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-40"
                  />
                </div>
              </div>
            </>
          )}

          {isV2 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">文本格式 (text_format)</label>
                  <select
                    value={textFormat}
                    onChange={(e) => setTextFormat(e.target.value as 'written' | 'spoken')}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="written">written (书面数字/符号)</option>
                    <option value="spoken">spoken (口语展开)</option>
                  </select>
                </div>
                <label className="flex items-center justify-between pt-4 cursor-pointer">
                  <span>逐字稿 verbatim</span>
                  <input
                    type="checkbox"
                    checked={verbatim}
                    onChange={(e) => setVerbatim(e.target.checked)}
                    className="rounded text-cyan-600"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  热词/专有名词表 keyterms（逗号或换行分隔，最多 128 个）
                </label>
                <textarea
                  rows={2}
                  value={keyterms}
                  onChange={(e) => setKeyterms(e.target.value)}
                  placeholder="例如：Fish Audio, Drama 3, S3 Pro"
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !file}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileAudio className="w-4 h-4" />}
          <span>{loading ? '正在识别转写...' : '开始语音转文本'}</span>
        </button>
      </form>

      {/* Right Result */}
      <div className="lg:col-span-7 space-y-4">
        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!result ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 p-14 text-center space-y-2">
            <FileAudio className="w-8 h-8 text-cyan-500 mx-auto opacity-80" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              上传或录制音频后，在此查看转写结果与时间戳
            </div>
            <p className="text-xs text-slate-400">
              支持导出 SRT / VTT 字幕，或一键把带有 &lt;|speaker:N|&gt; 和情绪标签的文稿发送回 TTS 工作台。
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Full Text Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">转写全文</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-slate-500">
                    时长 {formatTime(result.duration)}
                  </span>
                  {result.language && (
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      {result.language} ({result.language_code})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? '已复制' : '复制'}</span>
                  </button>

                  {result.segments?.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          triggerBlobDownload(
                            new Blob([buildSrt(result.segments)], { type: 'text/plain;charset=utf-8' }),
                            'transcript.srt'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>SRT</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerBlobDownload(
                            new Blob([buildVtt(result.segments)], { type: 'text/vtt;charset=utf-8' }),
                            'transcript.vtt'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>VTT</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => onSendTextToTts(result.text)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>发送到 TTS 合成</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-sm leading-relaxed whitespace-pre-wrap">
                {result.text || '(未检测到语音内容)'}
              </div>
            </div>

            {/* Speaker Turns */}
            {result.speaker_turns && result.speaker_turns.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-sm">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-cyan-500" />
                  <span>说话人分段 ({result.speaker_turns.length}) — 点击跳转试听</span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {result.speaker_turns.map((turn, idx) => (
                    <div
                      key={idx}
                      onClick={() => seekAudio(turn.start)}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-cyan-50/70 dark:hover:bg-cyan-950/30 border border-slate-200/70 dark:border-slate-800 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                          {turn.speaker}
                        </span>
                        <span className="font-mono text-slate-400">
                          {formatTime(turn.start)} → {formatTime(turn.end)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">{turn.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Word-level segments */}
            {result.segments && result.segments.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5 shadow-sm">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Subtitles className="w-4 h-4 text-cyan-500" />
                  <span>词级时间戳 ({result.segments.length})</span>
                </div>
                <div className="max-h-44 overflow-y-auto flex flex-wrap gap-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  {result.segments.map((seg, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => seekAudio(seg.start)}
                      title={`${seg.start.toFixed(2)}s - ${seg.end.toFixed(2)}s`}
                      className="px-1.5 py-0.5 rounded text-xs text-slate-700 dark:text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-700 dark:hover:text-cyan-300"
                    >
                      {seg.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
