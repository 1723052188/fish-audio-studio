import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Send,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { VoiceDesignCandidate, ZeroShotClip } from '../types/fish';
import { generateVoiceDesign } from '../lib/api';
import { base64ToBlob, triggerBlobDownload } from '../lib/audioUtils';
import { LANGUAGE_OPTIONS } from '../data/emotionTags';

interface VoiceDesignLabProps {
  onSendAsZeroShot: (clip: ZeroShotClip) => void;
  onOpenApiModal: () => void;
}

const DESIGN_PRESETS = [
  {
    label: '温柔治愈女声',
    instruction:
      'A warm, gentle, soothing young Chinese female voice with soft breathiness, calm pacing, suitable for bedtime storytelling and healing podcasts.',
    referenceText: '夜深了，窗外的风轻轻吹过，希望今晚的你也能拥有一个香甜的梦。',
    language: 'zh',
  },
  {
    label: '电影预告低沉男声',
    instruction:
      'A deep, resonant, cinematic middle-aged male narrator voice with gravel and dramatic authority, clear articulation, Hollywood movie trailer style.',
    referenceText: 'In a world where silence speaks louder than words, one voice will change everything.',
    language: 'en',
  },
  {
    label: '元气二次元少女',
    instruction:
      'An energetic, bright, cheerful teenage anime girl voice with lively pitch variation and crisp pronunciation, enthusiastic and playful.',
    referenceText: '太棒啦！今天的冒险就要开始咯，大家准备好了吗？',
    language: 'zh',
  },
  {
    label: '英伦知性播音员',
    instruction:
      'A refined, articulate British female documentary narrator in her 30s, crisp RP accent, warm intelligence, balanced and composed cadence.',
    referenceText: 'Across the misty highlands, ancient stories still echo through every valley.',
    language: 'en',
  },
];

export const VoiceDesignLab: React.FC<VoiceDesignLabProps> = ({
  onSendAsZeroShot,
  onOpenApiModal,
}) => {
  const [instruction, setInstruction] = useState(DESIGN_PRESETS[0].instruction);
  const [referenceText, setReferenceText] = useState(DESIGN_PRESETS[0].referenceText);
  const [language, setLanguage] = useState('zh');
  const [n, setN] = useState(2);
  const [speed, setSpeed] = useState(1.0);
  const [numStep, setNumStep] = useState(32);
  const [guidanceScale, setGuidanceScale] = useState(2.0);
  const [instructGuidanceScale, setInstructGuidanceScale] = useState(0);
  const [seed, setSeed] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<
    (VoiceDesignCandidate & { previewUrl: string })[]
  >([]);

  const handleDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim()) {
      setError('请输入声音设计提示词');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await generateVoiceDesign({
        instruction: instruction.trim(),
        reference_text: referenceText.trim() || undefined,
        language: language === 'auto' ? undefined : language,
        n,
        speed,
        num_step: numStep,
        guidance_scale: guidanceScale,
        instruct_guidance_scale: instructGuidanceScale,
        seed: seed.trim() ? Number(seed.trim()) : null,
      });

      // Revoke old URLs
      candidates.forEach((c) => URL.revokeObjectURL(c.previewUrl));

      const next = (res.candidates || []).map((c) => {
        const blob = base64ToBlob(c.audio_base64, 'audio/wav');
        return {
          ...c,
          previewUrl: URL.createObjectURL(blob),
        };
      });
      setCandidates(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '生成声音设计失败';
      setError(msg);
      if (msg.includes('API Key') || msg.includes('401')) {
        onOpenApiModal();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUseCandidate = (c: VoiceDesignCandidate & { previewUrl: string }) => {
    const blob = base64ToBlob(c.audio_base64, 'audio/wav');
    const file = new File([blob], `designed-voice-${c.index + 1}.wav`, { type: 'audio/wav' });
    onSendAsZeroShot({
      id: `vd-${c.id}-${Date.now()}`,
      name: `AI设计声音 #${c.index + 1}`,
      file,
      audioBase64: c.audio_base64,
      previewUrl: URL.createObjectURL(blob),
      text: c.text || referenceText.trim() || '',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Form */}
      <form
        onSubmit={handleDesign}
        className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
      >
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-cyan-500" />
            <span>AI 提示词造声实验室 (voice-design-1)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            纯文字描述即可凭空创造全新音色，满意后可一键送入 TTS 工作台作为零样本音色直接朗读长文！
          </p>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {DESIGN_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setInstruction(p.instruction);
                setReferenceText(p.referenceText);
                setLanguage(p.language);
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-cyan-500 text-slate-700 dark:text-slate-300"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium">
            声音特征描述 (instruction，最多 2000 字符) *
          </label>
          <textarea
            rows={4}
            required
            maxLength={2000}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="描述性别、年龄、音色质感、口音、情绪气质、语速节奏..."
            className="w-full p-3 rounded-xl text-xs leading-relaxed border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-medium">试听参考台词 (reference_text，可选，≤150 字)</label>
            <span className="text-[11px] font-mono text-slate-400">{referenceText.length}/150</span>
          </div>
          <textarea
            rows={2}
            maxLength={150}
            value={referenceText}
            onChange={(e) => setReferenceText(e.target.value)}
            placeholder="希望设计的声音试读的一句话..."
            className="w-full p-2.5 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">语言提示 (language)</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              {LANGUAGE_OPTIONS.slice(0, 14).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">候选音色数量 (n: 1-4)</label>
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setN(cnt)}
                  className={`py-2 rounded-lg text-xs font-mono border ${
                    n === cnt
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Fine-tuning params */}
        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-cyan-500" />
            <span>扩散采样参数</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="flex justify-between mb-0.5">
                <span className="text-slate-500">语速 speed</span>
                <span className="font-mono">{speed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <div className="flex justify-between mb-0.5">
                <span className="text-slate-500">步数 num_step</span>
                <span className="font-mono">{numStep}</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                step={4}
                value={numStep}
                onChange={(e) => setNumStep(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">guidance_scale</label>
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={guidanceScale}
                onChange={(e) => setGuidanceScale(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                随机种子 seed (可选)
              </label>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="随机"
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">
              instruct_guidance_scale (默认 0)
            </label>
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={instructGuidanceScale}
              onChange={(e) => setInstructGuidanceScale(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-cyan-500/20"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{loading ? '正在创造音色候选...' : `生成 ${n} 个候选音色`}</span>
        </button>
      </form>

      {/* Right Results */}
      <div className="lg:col-span-7 space-y-4">
        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {candidates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/50 p-14 text-center space-y-2">
            <Sparkles className="w-8 h-8 text-cyan-500 mx-auto opacity-80" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              等待生成你的专属 AI 音色
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              在左侧输入你想要的声音人设描述并点击生成。每次调用按单次请求计费，可一次返回 1–4 个不同声线的候选样例。
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {candidates.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      候选音色 #{c.index + 1}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {(c.duration_ms / 1000).toFixed(2)}s · {c.sample_rate} Hz
                    </span>
                    {c.language && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {c.language}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const blob = base64ToBlob(c.audio_base64, 'audio/wav');
                        triggerBlobDownload(blob, `fish-voice-design-${c.index + 1}.wav`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>下载样例</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUseCandidate(c)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>送入 TTS 零样本使用</span>
                    </button>
                  </div>
                </div>

                <audio controls src={c.previewUrl} className="w-full h-10" />

                {c.text && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl">
                    「{c.text}」
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
