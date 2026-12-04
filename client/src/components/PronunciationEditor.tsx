import React from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import type { PronunciationItem } from '../types/fish';

interface PronunciationEditorProps {
  items: PronunciationItem[];
  onChange: (items: PronunciationItem[]) => void;
}

export const PronunciationEditor: React.FC<PronunciationEditorProps> = ({ items, onChange }) => {
  const addItem = () => {
    onChange([
      ...items,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        key: '',
        value: '',
        type: 'alias',
        case_sensitive: false,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<PronunciationItem>) => {
    onChange(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
          <BookOpen className="w-3.5 h-3.5 text-cyan-500" />
          <span>自定义发音词典 ({items.length})</span>
        </div>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>添加词条</span>
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-[11px] text-slate-400">
          可纠正专有名词读音：选择 <b>alias</b> 做纯文本替换（如 API → 诶皮艾），或选择 <b>phoneme</b> 填拼音/Arpabet/罗马音。
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/70 space-y-2"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={item.key}
                  onChange={(e) => updateItem(item.id, { key: e.target.value })}
                  placeholder="原词 (如 Fish)"
                  className="px-2 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-transparent"
                />
                <input
                  type="text"
                  value={item.value}
                  onChange={(e) => updateItem(item.id, { value: e.target.value })}
                  placeholder={item.type === 'phoneme' ? '音标/拼音' : '替换读法'}
                  className="px-2 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2">
                  <select
                    value={item.type}
                    onChange={(e) =>
                      updateItem(item.id, { type: e.target.value as 'alias' | 'phoneme' })
                    }
                    className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    <option value="alias">alias (文本替换)</option>
                    <option value="phoneme">phoneme (音标读音)</option>
                  </select>
                  <label className="inline-flex items-center gap-1 text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.case_sensitive}
                      onChange={(e) => updateItem(item.id, { case_sensitive: e.target.checked })}
                      className="rounded border-slate-300 text-cyan-600"
                    />
                    <span>区分大小写</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="p-1 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
