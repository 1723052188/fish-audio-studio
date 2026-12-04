# Fish Audio Studio — 全功能文本转语音与语音实验室

基于 [Fish Audio 官方 API](https://docs.fish.audio/features/text-to-speech) 打造的前后端分离全功能 Web 工作台（**Node.js + Express** 后端代理 + **React + TypeScript + Tailwind CSS** 前端）。

## 核心功能一览

1. **TTS 语音合成工作台 (`POST /v1/tts` & `POST /v1/tts/stream/with-timestamp`)**
   - **推理引擎切换 (`model` header)**：支持 `s3-pro`、`s3-pro-free`、`drama-3`、`s2.1-pro`、`s2.1-pro-free`、`s2-pro`、`s1`，并自动根据所选模型适配能力与标签语法。
   - **64+ 官方情绪、语气与音效控制面板**：
     - 基础情绪（24种）、进阶情绪（25种）、语气标记（6种）、人声音效（11种，支持自动附带伴随拟声词）、停顿与环境音（5种）、常用组合预设（8套）。
     - 支持 `s3-pro` / `drama-3` 成对范围标签（`<whisper>`、`<emphasis>`、`<soft>`、`<fast>`、`<slow>`、`<stress>`、`<forceful>`）、实验性句中切换语言标签（`<french>` 等）以及 `<|phoneme_start|>...<|phoneme_end|>` 精确发音标注。
     - 支持自由输入自然语言演艺指令 `[...]`，以及 `(tag)` ↔ `[tag]` 一键语法互转。
   - **多角色对话剧本模式**：可视化编排 `<|speaker:0|>`、`<|speaker:1|>` 等多角色台词，为每个角色分配不同的 `reference_id[]` 与每句情绪。
   - **即时零样本声音克隆 (`references` + `application/msgpack`)**：直接上传音频或用浏览器麦克风录制 10–30 秒人声（支持调用 ASR 一键识别字幕），后端使用 MessagePack 二进制协议直传 Fish Audio，无需训练即可即时复刻音色。
   - **全量音频与韵律参数**：支持 `mp3` / `wav` / `opus` / `pcm` 格式、各格式合法采样率、MP3/Opus 比特率、语速 (`0.5x–2.0x`)、音量 (`-20dB ~ +20dB`)、响度均衡、延迟模式 (`balanced` / `normal` / `low`)、BCP-47 语言提示、文本标准化、高级采样参数（`temperature` / `top_p` / `repetition_penalty` / `chunk_length` / `min_chunk_length` / `max_new_tokens` / `condition_on_previous_chunks` / `early_stop_threshold` / `quality-guard`）及自定义发音词典（`alias` / `phoneme`）。
   - **交互式波形播放器、词级同步字幕与多格式下载**：
     - 基于 Web Audio API 渲染可点击跳转的音频波形（`pcm` 格式自动封装 WAV 播放并同时提供 PCM/WAV 下载）。
     - 开启词级时间戳后，播放时卡拉 OK 式高亮当前朗读词元，支持一键导出 **SRT / WebVTT / JSON** 字幕文件。
     - 本地磁盘持久化历史记录（`server/data/history/`），随时回放、回填参数、下载或删除。

2. **声音模型库与克隆管理 (`GET /model`, `GET /model/{id}`, `POST /model`, `DELETE /model/{id}`)**
   - 支持发现热门声音、筛选官方授权声音 (`licensed`)、查看我的克隆模型 (`self=true`)、本地收藏常用音色。
   - 支持关键词搜索、语言筛选、Tag 筛选、排序（综合/热度/最新）、按 Model ID 精确查询、在线试听官方样例。
   - 支持在网页直接上传音频或录音创建永久自定义 TTS 声音模型 (`train_mode=fast`)，以及删除个人模型。

3. **AI 声音设计实验室 (`POST /v1/voice-design`)**
   - 纯文字提示词生成 1–4 个全新候选音色，支持试听、下载，并可**一键送入 TTS 工作台作为零样本音色直接朗读长文**。

4. **ASR 语音转文本工作台 (`POST /v1/asr`)**
   - 支持 `transcribe-2-pro`、`transcribe-1-pro`、`transcribe-1`，支持说话人分离 (`diarize`)、情绪/事件标签 (`tag_audio_events`)、热词表 (`keyterms`)、词级时间戳、SRT/VTT 导出，并可一键将转写文本发回 TTS 换声重配。

5. **API Key 与账户余额状态 (`GET /apikey/self`, `GET /wallet/self/api-credit`, `GET /wallet/self/package`)**
   - 支持在 `.env` 配置 `FISH_API_KEY`，或直接在网页右上角「API 设置」弹窗中输入并即时验证余额与权限。

## 快速开始

### 1. 安装依赖
```bash
npm run install:all
```

### 2. 配置 API Key（二选一）
- **方式 A（推荐，服务端配置）**：复制 `.env.example` 为 `.env`，填入你的 Fish Audio API Key：
  ```env
  FISH_API_KEY=你的_API_KEY
  PORT=3001
  ```
- **方式 B（网页端配置）**：直接启动后，点击页面右上角「配置 API Key」输入即可。

### 3. 启动开发环境
```bash
npm run dev
```
- 前端地址：`http://localhost:5173`
- 后端地址：`http://localhost:3001`

### 4. 生产构建与单端口运行
```bash
npm run build
npm start
```
构建完成后访问 `http://localhost:3001` 即可同时使用前后端完整功能。
