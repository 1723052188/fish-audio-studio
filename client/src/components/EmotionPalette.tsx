import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Search,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { TtsModelId } from '../types/fish';
import {
  ADVANCED_EMOTIONS,
  AUDIO_EFFECTS,
  BASIC_EMOTIONS,
  SCOPED_TAGS,
  SPECIAL_AND_PAUSES,
  TONE_MARKERS,
  TONE_PRESETS,
  formatTagForModel,
  getModelInfo,
} from '../data/emotionTags';

interface EmotionPaletteProps {
  model: TtsModelId;
  onInsertText: (snippet: string) => void;
  onWrapSelection: (openTag: string, closeTag: string, placeholder: string) => void;
  onConvertSyntax: () => void;
}

type CategoryKey = 'presets' | 'basic' | 'advanced' | 'tone' | 'effects' | 'special' | 'scoped';

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'presets', label: '组合预设' },
  { key: 'basic', label: '基础情绪 (24)' },
  { key: 'advanced', label: '进阶情绪 (25)' },
  { key: 'tone', label: '语气控制' },
  { key: 'effects', label: '人声音效' },
  { key: 'special', label: '停顿/环境' },
  { key: 'scoped', label: '局部标签 / 发音' },
];

export const EmotionPalette: React.FC<EmotionPaletteProps> = ({
  model,
  onInsertText,
  onWrapSelection,
  onConvertSyntax,
}) => {
  const [category, setCategory] = useState<CategoryKey>('basic');
  const [search, setSearch] = useState('');
  const [customCue, setCustomCue] = useState('');
  const [appendTrailing, setAppendTrailing] = useState(true);

  const modelInfo = getModelInfo(model);
  const isS1 = model === 's1';

  const allFlatTags = useMemo(() => {
    return [
      ...BASIC_EMOTIONS,
      ...ADVANCED_EMOTIONS,
      ...TONE_MARKERS,
      ...AUDIO_EFFECTS,
      ...SPECIAL_AND_PAUSES,
    ];
  }, []);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return allFlatTags.filter(
      (it) =>
        (!isS1 || !it.s1Unsupported) &&
        (it.tag.toLowerCase().includes(q) || it.zh.includes(q))
    );
  }, [search, allFlatTags, isS1]);

  const handleTagClick = (tag: string, trailingText?: string) => {
    const formatted = formatTagForModel(tag, model);
    const suffix = appendTrailing && trailingText ? ` ${trailingText}` : ' ';
    onInsertText(`${formatted}${suffix}`);
  };

  const handleInsertCustomCue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customCue.trim().replace(/^[\[(]+|[\])]+$/g, '');
    if (!cleaned) return;
    onInsertText(`${formatTagForModel(cleaned, model)} `);
    setCustomCue('');
  };

  const renderTagList = (items: typeof BASIC_EMOTIONS) => {
    const filtered = items.filter((it) => !isS1 || !it.s1Unsupported);
    return (
      <div className="flex flex-wrap gap-1.5">
        {filtered.map((item) => (
          <button
            key={item.tag}
            type="button"
            onClick={() => handleTagClick(item.tag, item.trailingText)}
            className="group inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 hover:border-cyan-500 hover:bg-cyan-50/70 dark:hover:bg-cyan-950/40 transition-colors"
            title={`插入 ${formatTagForModel(item.tag, model)}${item.trailingText ? ` (附带: ${item.trailingText})` : ''}`}
          >
            <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-cyan-700 dark:group-hover:text-cyan-300">
              {item.zh}
            </span>
            <span className="text-[10px] font-mono text-slate-400 group-hover:text-cyan-600/80 dark:group-hover:text-cyan-400/80">
              {formatTagForModel(item.tag, model)}
            </span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-3">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            语气、情绪与演艺标签面板
          </span>
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-mono">
            当前语法：{isS1 ? '(圆括号 S1)' : '[方括号 S2/S3/Drama3]'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onConvertSyntax}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-400"
            title="将文本中的 (tag) 与 [tag] 互转以适配当前模型"
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>语法适配当前模型</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索情绪/音效..."
              className="w-36 sm:w-44 pl-7 pr-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
        </div>
      </div>

      {/* Category tabs */}
      {!searchResults && (
        <div className="flex flex-wrap gap-1 border-b border-slate-200/80 dark:border-slate-800 pb-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Tag content */}
      <div className="max-h-44 overflow-y-auto pr-1">
        {searchResults ? (
          searchResults.length > 0 ? (
            renderTagList(searchResults)
          ) : (
            <p className="text-xs text-slate-400 py-2">未找到匹配标签，可使用下方自由演艺指令直接输入。</p>
          )
        ) : category === 'presets' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TONE_PRESETS.map((preset) => {
              const snippet = preset.tags.map((t) => formatTagForModel(t, model)).join('') + ' ';
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onInsertText(snippet)}
                  className="text-left p-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 hover:border-cyan-500 transition-colors"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {preset.name}
                  </div>
                  <div className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 truncate mt-0.5">
                    {snippet.trim()}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">{preset.description}</div>
                </button>
              );
            })}
          </div>
        ) : category === 'basic' ? (
          renderTagList(BASIC_EMOTIONS)
        ) : category === 'advanced' ? (
          renderTagList(ADVANCED_EMOTIONS)
        ) : category === 'tone' ? (
          renderTagList(TONE_MARKERS)
        ) : category === 'effects' ? (
          <div className="space-y-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={appendTrailing}
                onChange={(e) => setAppendTrailing(e.target.checked)}
                className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>插入音效时自动附带官方推荐伴随拟声词（如「哈哈哈」「唉」「咳咳」）提升自然度</span>
            </label>
            {renderTagList(AUDIO_EFFECTS)}
          </div>
        ) : category === 'special' ? (
          renderTagList(SPECIAL_AND_PAUSES)
        ) : (
          <div className="space-y-2.5">
            {!modelInfo.supportsScopedTags && (
              <div className="text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800/60">
                提示：成对范围标签 (&lt;whisper&gt;...&lt;/whisper&gt;) 为 <b>s3-pro / s3-pro-free / drama-3</b> 专属特性，当前模型为 {model}。
              </div>
            )}
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                成对演艺范围标签（先选中文本再点击即可包裹）：
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SCOPED_TAGS.filter((s) => s.group === 'delivery').map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => onWrapSelection(`<${item.tag}>`, `</${item.tag}>`, '此处为局部效果文本')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:border-indigo-500"
                  >
                    <span>{item.zh}</span>
                    <span className="text-[10px] font-mono opacity-75">&lt;{item.tag}&gt;</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                实验性句中语言切换标签（Drama 3）与精确音标控制：
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SCOPED_TAGS.filter((s) => s.group === 'language').map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => onWrapSelection(`<${item.tag}>`, `</${item.tag}>`, 'phrase')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-cyan-500"
                  >
                    <span>{item.zh}</span>
                    <span className="text-[10px] font-mono text-slate-400">&lt;{item.tag}&gt;</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    onWrapSelection('<|phoneme_start|>', '<|phoneme_end|>', 'pinyin / arpabet')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>精确发音标注 &lt;|phoneme_start|&gt;</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom free-form natural language direction (S2/S3/Drama-3) */}
      {!isS1 && (
        <form onSubmit={handleInsertCustomCue} className="flex items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          <Wand2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          <input
            type="text"
            value={customCue}
            onChange={(e) => setCustomCue(e.target.value)}
            placeholder="自定义自然语言演艺指令，例如：忍着哭腔强颜欢笑 / warm and nostalgic / 非常激动地说"
            className="flex-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          />
          <button
            type="submit"
            disabled={!customCue.trim()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-medium shrink-0"
          >
            插入 [指令]
          </button>
        </form>
      )}
    </div>
  );
};
