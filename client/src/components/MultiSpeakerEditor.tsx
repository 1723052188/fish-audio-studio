import React from 'react';
import { Library, Plus, Trash2, Users } from 'lucide-react';
import type { SelectedVoice } from '../types/fish';

export interface SpeakerSlot {
  id: string;
  name: string;
  referenceId: string;
  voiceTitle: string;
}

export interface DialogueTurn {
  id: string;
  speakerIndex: number;
  emotion: string;
  text: string;
}

interface MultiSpeakerEditorProps {
  speakers: SpeakerSlot[];
  turns: DialogueTurn[];
  savedVoices: SelectedVoice[];
  onSpeakersChange: (speakers: SpeakerSlot[]) => void;
  onTurnsChange: (turns: DialogueTurn[]) => void;
  onPickVoiceFromLibrary: (speakerIndex: number) => void;
}

const SPEAKER_COLORS = [
  'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
];

export function compileMultiSpeakerText(turns: DialogueTurn[]): string {
  return turns
    .filter((t) => t.text.trim())
    .map((t) => {
      const emo = t.emotion.trim() ? `[${t.emotion.trim().replace(/^\[|\]$/g, '')}] ` : '';
      return `<|speaker:${t.speakerIndex}|>${emo}${t.text.trim()}`;
    })
    .join('\n');
}

export const MultiSpeakerEditor: React.FC<MultiSpeakerEditorProps> = ({
  speakers,
  turns,
  savedVoices,
  onSpeakersChange,
  onTurnsChange,
  onPickVoiceFromLibrary,
}) => {
  const addSpeaker = () => {
    const idx = speakers.length;
    onSpeakersChange([
      ...speakers,
      {
        id: `spk-${Date.now()}`,
        name: `角色 ${idx}`,
        referenceId: '',
        voiceTitle: '',
      },
    ]);
  };

  const removeSpeaker = (index: number) => {
    if (speakers.length <= 2) return;
    const next = speakers.filter((_, i) => i !== index);
    onSpeakersChange(next);
    onTurnsChange(
      turns.map((t) => ({
        ...t,
        speakerIndex: t.speakerIndex >= next.length ? next.length - 1 : t.speakerIndex,
      }))
    );
  };

  const updateSpeaker = (index: number, patch: Partial<SpeakerSlot>) => {
    onSpeakersChange(speakers.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const addTurn = () => {
    const lastSpk = turns.length > 0 ? turns[turns.length - 1].speakerIndex : 0;
    const nextSpk = (lastSpk + 1) % Math.max(1, speakers.length);
    onTurnsChange([
      ...turns,
      {
        id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        speakerIndex: nextSpk,
        emotion: '',
        text: '',
      },
    ]);
  };

  const updateTurn = (id: string, patch: Partial<DialogueTurn>) => {
    onTurnsChange(turns.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTurn = (id: string) => {
    if (turns.length <= 1) return;
    onTurnsChange(turns.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-4">
      {/* Cast / Speakers section */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <Users className="w-4 h-4 text-cyan-500" />
            <span>角色音色分配（对应 API 的 reference_id[] 与 &lt;|speaker:N|&gt;）</span>
          </div>
          <button
            type="button"
            onClick={addSpeaker}
            disabled={speakers.length >= 6}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>添加角色</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {speakers.map((spk, idx) => (
            <div
              key={spk.id}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/70 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono border shrink-0 ${
                      SPEAKER_COLORS[idx % SPEAKER_COLORS.length]
                    }`}
                  >
                    speaker:{idx}
                  </span>
                  <input
                    type="text"
                    value={spk.name}
                    onChange={(e) => updateSpeaker(idx, { name: e.target.value })}
                    className="w-full text-xs font-medium bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-cyan-500 focus:outline-none py-0.5"
                    placeholder={`角色 ${idx}`}
                  />
                </div>
                {speakers.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeSpeaker(idx)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={spk.referenceId}
                  onChange={(e) =>
                    updateSpeaker(idx, { referenceId: e.target.value, voiceTitle: '' })
                  }
                  placeholder="粘贴声音模型 ID，或从模型库选择..."
                  className="flex-1 px-2 py-1 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => onPickVoiceFromLibrary(idx)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500/15 hover:text-cyan-600 dark:hover:text-cyan-400 shrink-0"
                  title="前往声音模型库为此角色选音色"
                >
                  <Library className="w-3.5 h-3.5" />
                  <span>选音色</span>
                </button>
              </div>

              {savedVoices.length > 0 && (
                <select
                  value={spk.referenceId}
                  onChange={(e) => {
                    const found = savedVoices.find((v) => v.id === e.target.value);
                    if (found) {
                      updateSpeaker(idx, { referenceId: found.id, voiceTitle: found.title });
                    }
                  }}
                  className="w-full px-2 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                >
                  <option value="">
                    {spk.voiceTitle ? `当前：${spk.voiceTitle}` : '— 快速选用收藏/最近声音 —'}
                  </option>
                  {savedVoices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.id.slice(0, 8)}…)
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Dialogue lines */}
      <div className="space-y-2.5">
        {turns.map((turn, idx) => (
          <div
            key={turn.id}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-slate-400">#{idx + 1}</span>
              <select
                value={turn.speakerIndex}
                onChange={(e) => updateTurn(turn.id, { speakerIndex: Number(e.target.value) })}
                className="px-2 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                {speakers.map((s, sIdx) => (
                  <option key={s.id} value={sIdx}>
                    {s.name} (speaker:{sIdx})
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={turn.emotion}
                onChange={(e) => updateTurn(turn.id, { emotion: e.target.value })}
                placeholder="情绪/演艺指令 (可选，如 excited, whispering)"
                className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-cyan-500"
              />

              {turns.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTurn(turn.id)}
                  className="p-1 text-slate-400 hover:text-rose-500 ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <textarea
              rows={2}
              value={turn.text}
              onChange={(e) => updateTurn(turn.id, { text: e.target.value })}
              placeholder="输入该角色的台词（同样支持内联 [laughing] / <whisper>...</whisper> 等标签）..."
              className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-950/60 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 resize-y"
            />
          </div>
        ))}

        <button
          type="button"
          onClick={addTurn}
          className="w-full py-2.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>新增一句对话台词</span>
        </button>
      </div>
    </div>
  );
};
