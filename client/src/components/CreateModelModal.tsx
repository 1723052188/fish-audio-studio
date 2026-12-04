import React, { useState } from 'react';
import { AlertCircle, Image as ImageIcon, Loader2, Sparkles, Trash2, Upload, X } from 'lucide-react';
import type { ModelEntity } from '../types/fish';
import { createVoiceModel } from '../lib/api';
import { AudioRecorderButton } from './AudioRecorderButton';

interface CreateModelModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (model: ModelEntity) => void;
}

interface VoiceFileEntry {
  id: string;
  file: File;
  text: string;
  previewUrl: string;
}

export const CreateModelModal: React.FC<CreateModelModalProps> = ({ open, onClose, onCreated }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'unlist'>('private');
  const [enhanceAudio, setEnhanceAudio] = useState(true);
  const [generateSample, setGenerateSample] = useState(false);
  const [voices, setVoices] = useState<VoiceFileEntry[]>([]);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const addFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    const entries: VoiceFileEntry[] = arr.map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      file: f,
      text: '',
      previewUrl: URL.createObjectURL(f),
    }));
    setVoices((prev) => [...prev, ...entries].slice(0, 20));
  };

  const removeVoice = (id: string) => {
    setVoices((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((v) => v.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('请填写模型名称');
      return;
    }
    if (voices.length === 0) {
      setError('请至少上传或录制 1 个声音样本文件');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      if (description.trim()) formData.append('description', description.trim());
      formData.append('visibility', visibility);
      formData.append('enhance_audio_quality', String(enhanceAudio));
      formData.append('generate_sample', String(generateSample));
      if (tags.trim()) formData.append('tags', tags.trim());

      const texts = voices.map((v) => v.text.trim());
      if (texts.some(Boolean)) {
        formData.append('texts', JSON.stringify(texts));
      }

      for (const v of voices) {
        formData.append('voices', v.file, v.file.name);
      }
      if (coverImage) {
        formData.append('cover_image', coverImage, coverImage.name);
      }

      const created = await createVoiceModel(formData);
      onCreated(created);
      // reset
      setTitle('');
      setDescription('');
      setTags('');
      setVoices([]);
      setCoverImage(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建声音模型失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-500" />
              <span>创建自定义声音克隆模型 (POST /model)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              使用 Fast 训练模式，创建完成后立即可用于 TTS 合成
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">模型名称 *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：我的专属播音员"
                className="w-full px-3 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">可见性 (Visibility)</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'private' | 'unlist')}
                className="w-full px-3 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="private">Private (仅自己可见)</option>
                <option value="unlist">Unlist (仅链接可见)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">模型简介 (可选)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述该声音的特点、适用场景..."
              className="w-full px-3 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">标签 (逗号分隔，可选)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="中文, 女声, 温柔"
                className="w-full px-3 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">封面图 (可选)</label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs border border-dashed border-slate-300 dark:border-slate-700 hover:border-cyan-500 cursor-pointer bg-slate-50 dark:bg-slate-950">
                <ImageIcon className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {coverImage ? coverImage.name : '选择封面图片...'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setCoverImage(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          {/* Voice samples */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium">
                参考人声音频 *（1–20 个，建议 10–30 秒无背景噪声清晰人声）
              </label>
              <span className="text-[11px] text-slate-400">{voices.length} / 20</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>上传音频文件</span>
                <input
                  type="file"
                  accept="audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <AudioRecorderButton onRecorded={(file) => addFiles([file])} label="现场录音" />
            </div>

            {voices.length > 0 && (
              <div className="space-y-2 pt-1">
                {voices.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium truncate">{entry.file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeVoice(entry.id)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <audio controls src={entry.previewUrl} className="w-full h-7" />
                    <input
                      type="text"
                      value={entry.text}
                      onChange={(e) =>
                        setVoices((prev) =>
                          prev.map((v) => (v.id === entry.id ? { ...v, text: e.target.value } : v))
                        )
                      }
                      placeholder="对应字幕文本（留空则由 Fish Audio 自动 ASR 识别）"
                      className="w-full px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enhanceAudio}
                onChange={(e) => setEnhanceAudio(e.target.checked)}
                className="rounded text-cyan-600"
              />
              <span>自动增强音频质量 (enhance_audio_quality)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={generateSample}
                onChange={(e) => setGenerateSample(e.target.checked)}
                className="rounded text-cyan-600"
              />
              <span>自动生成试听样例 (generate_sample)</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-sm font-medium"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? '正在创建克隆模型...' : '立即创建模型'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
