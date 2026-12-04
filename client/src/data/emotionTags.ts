import type { AudioFormat, TtsModelId } from '../types/fish';

export interface TtsModelInfo {
  id: TtsModelId;
  name: string;
  badge: string;
  description: string;
  tagSyntax: 'bracket' | 'paren';
  supportsScopedTags: boolean;
  supportsMultiSpeaker: boolean;
  supportsLowLatency: boolean;
  autoManagesSampling: boolean;
  deprecated?: boolean;
}

export const TTS_MODELS: TtsModelInfo[] = [
  {
    id: 's3-pro',
    name: 'S3 Pro',
    badge: '最新推荐',
    description: '旗舰模型，支持 [自然语言指令]、<标签>范围控制</标签> 与多角色对话，采样由服务端自动优化',
    tagSyntax: 'bracket',
    supportsScopedTags: true,
    supportsMultiSpeaker: true,
    supportsLowLatency: true,
    autoManagesSampling: true,
  },
  {
    id: 's3-pro-free',
    name: 'S3 Pro Free',
    badge: '免费额度',
    description: 'S3 Pro 免费开发者层（公平使用限制，不支持 low 低延迟模式）',
    tagSyntax: 'bracket',
    supportsScopedTags: true,
    supportsMultiSpeaker: true,
    supportsLowLatency: false,
    autoManagesSampling: true,
  },
  {
    id: 'drama-3',
    name: 'Drama 3',
    badge: '戏剧演绎',
    description: '专为影视/有声书演艺打造，支持跨语言演艺指令、细粒度范围标签与实验性句中切换语言',
    tagSyntax: 'bracket',
    supportsScopedTags: true,
    supportsMultiSpeaker: true,
    supportsLowLatency: true,
    autoManagesSampling: false,
  },
  {
    id: 's2.1-pro',
    name: 'S2.1 Pro',
    badge: '高速稳定',
    description: '高吞吐 S2 迭代版，支持 [方括号] 自然语言情绪指令与多角色对话',
    tagSyntax: 'bracket',
    supportsScopedTags: false,
    supportsMultiSpeaker: true,
    supportsLowLatency: true,
    autoManagesSampling: false,
  },
  {
    id: 's2.1-pro-free',
    name: 'S2.1 Pro Free',
    badge: '免费',
    description: 'S2.1 Pro 免费层版本',
    tagSyntax: 'bracket',
    supportsScopedTags: false,
    supportsMultiSpeaker: true,
    supportsLowLatency: true,
    autoManagesSampling: false,
  },
  {
    id: 's2-pro',
    name: 'S2 Pro',
    badge: 'S2 经典',
    description: '经典 S2 世代模型，支持 [方括号] 开放自然语言控制与多角色对话',
    tagSyntax: 'bracket',
    supportsScopedTags: false,
    supportsMultiSpeaker: true,
    supportsLowLatency: true,
    autoManagesSampling: false,
  },
  {
    id: 's1',
    name: 'S1 (Legacy)',
    badge: '即将退役',
    description: '旧版模型，使用 (圆括号) 固定情绪标签，不支持多角色（将于 2026-12-31 退役）',
    tagSyntax: 'paren',
    supportsScopedTags: false,
    supportsMultiSpeaker: false,
    supportsLowLatency: true,
    autoManagesSampling: false,
    deprecated: true,
  },
];

export interface TagItem {
  tag: string;
  zh: string;
  trailingText?: string;
  s1Unsupported?: boolean;
}

export const BASIC_EMOTIONS: TagItem[] = [
  { tag: 'happy', zh: '开心' },
  { tag: 'sad', zh: '悲伤' },
  { tag: 'angry', zh: '愤怒' },
  { tag: 'excited', zh: '兴奋' },
  { tag: 'calm', zh: '平静' },
  { tag: 'nervous', zh: '紧张' },
  { tag: 'confident', zh: '自信' },
  { tag: 'surprised', zh: '惊讶' },
  { tag: 'satisfied', zh: '满意' },
  { tag: 'delighted', zh: '欣喜' },
  { tag: 'scared', zh: '害怕' },
  { tag: 'worried', zh: '担忧' },
  { tag: 'upset', zh: '难过' },
  { tag: 'frustrated', zh: '沮丧' },
  { tag: 'depressed', zh: '压抑' },
  { tag: 'empathetic', zh: '共情' },
  { tag: 'embarrassed', zh: '尴尬' },
  { tag: 'disgusted', zh: '厌恶' },
  { tag: 'moved', zh: '感动' },
  { tag: 'proud', zh: '自豪' },
  { tag: 'relaxed', zh: '放松' },
  { tag: 'grateful', zh: '感激' },
  { tag: 'curious', zh: '好奇' },
  { tag: 'sarcastic', zh: '讽刺' },
];

export const ADVANCED_EMOTIONS: TagItem[] = [
  { tag: 'disdainful', zh: '轻蔑' },
  { tag: 'unhappy', zh: '不悦' },
  { tag: 'anxious', zh: '焦虑' },
  { tag: 'hysterical', zh: '歇斯底里' },
  { tag: 'indifferent', zh: '冷漠' },
  { tag: 'uncertain', zh: '犹豫' },
  { tag: 'doubtful', zh: '怀疑' },
  { tag: 'confused', zh: '困惑' },
  { tag: 'disappointed', zh: '失望' },
  { tag: 'regretful', zh: '后悔' },
  { tag: 'guilty', zh: '愧疚' },
  { tag: 'ashamed', zh: '羞愧' },
  { tag: 'jealous', zh: '嫉妒' },
  { tag: 'envious', zh: '羡慕' },
  { tag: 'hopeful', zh: '满怀希望' },
  { tag: 'optimistic', zh: '乐观' },
  { tag: 'pessimistic', zh: '悲观' },
  { tag: 'nostalgic', zh: '怀旧' },
  { tag: 'lonely', zh: '孤独' },
  { tag: 'bored', zh: '无聊' },
  { tag: 'contemptuous', zh: '鄙夷' },
  { tag: 'sympathetic', zh: '同情' },
  { tag: 'compassionate', zh: '慈悲' },
  { tag: 'determined', zh: '坚定' },
  { tag: 'resigned', zh: '无奈放弃' },
];

export const TONE_MARKERS: TagItem[] = [
  { tag: 'whispering', zh: '耳语低声' },
  { tag: 'soft tone', zh: '柔和轻声' },
  { tag: 'shouting', zh: '大喊' },
  { tag: 'screaming', zh: '尖叫' },
  { tag: 'in a hurry tone', zh: '急促催促' },
  { tag: 'emphasis', zh: '重读强调', s1Unsupported: true },
];

export const AUDIO_EFFECTS: TagItem[] = [
  { tag: 'laughing', zh: '大笑', trailingText: '哈哈哈，' },
  { tag: 'chuckling', zh: '轻笑', trailingText: '呵呵，' },
  { tag: 'sighing', zh: '叹气', trailingText: '唉，' },
  { tag: 'sobbing', zh: '啜泣' },
  { tag: 'crying loudly', zh: '大哭' },
  { tag: 'groaning', zh: '呻吟', trailingText: '呃，' },
  { tag: 'panting', zh: '喘气', trailingText: '呼…呼…' },
  { tag: 'gasping', zh: '倒吸气', trailingText: '嘶——' },
  { tag: 'yawning', zh: '打哈欠' },
  { tag: 'snoring', zh: '打鼾' },
  { tag: 'clear throat', zh: '清嗓子', trailingText: '咳咳，', s1Unsupported: true },
];

export const SPECIAL_AND_PAUSES: TagItem[] = [
  { tag: 'break', zh: '短停顿' },
  { tag: 'long-break', zh: '长停顿' },
  { tag: 'audience laughing', zh: '观众笑声' },
  { tag: 'background laughter', zh: '背景笑声' },
  { tag: 'crowd laughing', zh: '人群大笑' },
];

export interface ScopedTagItem {
  tag: string;
  zh: string;
  group: 'delivery' | 'language';
}

export const SCOPED_TAGS: ScopedTagItem[] = [
  { tag: 'whisper', zh: '局部耳语', group: 'delivery' },
  { tag: 'emphasis', zh: '局部强调', group: 'delivery' },
  { tag: 'soft', zh: '局部轻柔', group: 'delivery' },
  { tag: 'fast', zh: '局部加速', group: 'delivery' },
  { tag: 'slow', zh: '局部放慢', group: 'delivery' },
  { tag: 'stress', zh: '局部重音', group: 'delivery' },
  { tag: 'forceful', zh: '局部铿锵', group: 'delivery' },
  { tag: 'french', zh: '法语切换', group: 'language' },
  { tag: 'japanese', zh: '日语切换', group: 'language' },
  { tag: 'chinese', zh: '中文切换', group: 'language' },
  { tag: 'spanish', zh: '西语切换', group: 'language' },
  { tag: 'german', zh: '德语切换', group: 'language' },
  { tag: 'korean', zh: '韩语切换', group: 'language' },
  { tag: 'italian', zh: '意语切换', group: 'language' },
];

export interface TonePreset {
  name: string;
  tags: string[];
  description: string;
}

export const TONE_PRESETS: TonePreset[] = [
  { name: '神秘低语', tags: ['mysterious', 'whispering'], description: '悬疑/鬼故事旁白' },
  { name: '愤怒咆哮', tags: ['angry', 'shouting'], description: '情绪爆发/争吵' },
  { name: '悲伤叹息', tags: ['sad', 'sighing'], description: '失落/告别场景' },
  { name: '兴奋大笑', tags: ['excited', 'laughing'], description: '惊喜/欢庆气氛' },
  { name: '温柔安慰', tags: ['empathetic', 'soft tone'], description: '治愈/睡前陪伴' },
  { name: '紧张犹豫', tags: ['nervous', 'uncertain'], description: '忐忑/心虚对话' },
  { name: '专业播音', tags: ['confident', 'calm'], description: '新闻/纪录片旁白' },
  { name: '讽刺挖苦', tags: ['sarcastic', 'chuckling'], description: '反讽/阴阳怪气' },
];

export const SAMPLE_SCRIPTS = [
  {
    label: '情绪演绎（中文）',
    text: '[warm and friendly] 欢迎来到 Fish Audio 语音工作台！[break] [excited] 你只需要在文本里加入简单的标签，就能让声音瞬间拥有丰富的情感。[break] [whispering] 甚至可以像这样悄悄地对你说一句秘密——[break] [laughing] 哈哈哈，是不是超级神奇？',
  },
  {
    label: 'Drama 3 范围标签',
    text: '[calm, cinematic narrator] 夜色渐深，雨点敲打着玻璃窗。[break] 他停下脚步，压低声音说道：<whisper>千万不要回头看。</whisper>[long-break] [determined] 无论前面有什么，我们都必须<emphasis>坚持到底</emphasis>！',
  },
  {
    label: 'English Expressive',
    text: '[excited] Welcome to Fish Audio Studio! [break] You can switch between [calm] calm narration, <whisper>secretive whispers</whisper>, and [laughing] ha ha ha, genuine laughter — all in one seamless take!',
  },
  {
    label: '多角色对话示例',
    text: '<|speaker:0|>[curious] 你听说 Fish Audio 新出的 S3 Pro 和 Drama 3 模型了吗？\n<|speaker:1|>[excited] 当然听说了！[chuckling] 呵呵，它居然可以在一句话里直接控制情绪和局部耳语。\n<|speaker:0|>[surprised] 真的吗？那我们赶紧试一段看看效果！',
  },
];

export const LANGUAGE_OPTIONS = [
  { value: 'auto', label: '自动检测 (Auto)' },
  { value: 'zh', label: '中文 (zh)' },
  { value: 'zh-CN', label: '简体中文 (zh-CN)' },
  { value: 'zh-TW', label: '繁体中文 (zh-TW)' },
  { value: 'en', label: 'English (en)' },
  { value: 'en-US', label: 'English US (en-US)' },
  { value: 'en-GB', label: 'English UK (en-GB)' },
  { value: 'ja', label: '日本語 (ja)' },
  { value: 'ko', label: '한국어 (ko)' },
  { value: 'es', label: 'Español (es)' },
  { value: 'fr', label: 'Français (fr)' },
  { value: 'de', label: 'Deutsch (de)' },
  { value: 'pt', label: 'Português (pt)' },
  { value: 'ru', label: 'Русский (ru)' },
  { value: 'ar', label: 'العربية (ar)' },
  { value: 'hi', label: 'हिन्दी (hi)' },
  { value: 'it', label: 'Italiano (it)' },
  { value: 'tr', label: 'Türkçe (tr)' },
  { value: 'sv', label: 'Svenska (sv)' },
  { value: 'ms', label: 'Bahasa Melayu (ms)' },
];

export const SAMPLE_RATES_BY_FORMAT: Record<AudioFormat, { value: string; label: string }[]> = {
  mp3: [
    { value: '', label: '默认 (44100 Hz)' },
    { value: '44100', label: '44100 Hz' },
    { value: '32000', label: '32000 Hz' },
  ],
  wav: [
    { value: '', label: '默认 (44100 Hz)' },
    { value: '44100', label: '44100 Hz (CD)' },
    { value: '32000', label: '32000 Hz' },
    { value: '24000', label: '24000 Hz' },
    { value: '16000', label: '16000 Hz (语音)' },
    { value: '8000', label: '8000 Hz (电话)' },
  ],
  pcm: [
    { value: '', label: '默认 (44100 Hz)' },
    { value: '44100', label: '44100 Hz (16-bit mono)' },
    { value: '32000', label: '32000 Hz' },
    { value: '24000', label: '24000 Hz' },
    { value: '16000', label: '16000 Hz' },
    { value: '8000', label: '8000 Hz' },
  ],
  opus: [
    { value: '', label: '默认 (48000 Hz)' },
    { value: '48000', label: '48000 Hz (Opus 固定)' },
  ],
};

export function formatTagForModel(tag: string, model: TtsModelId): string {
  return model === 's1' ? `(${tag})` : `[${tag}]`;
}

export function getModelInfo(model: TtsModelId): TtsModelInfo {
  return TTS_MODELS.find((m) => m.id === model) || TTS_MODELS[0];
}
