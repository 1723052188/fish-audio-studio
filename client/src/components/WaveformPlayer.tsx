import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Pause,
  Play,
  Repeat,
  Volume2,
  VolumeX,
  Subtitles,
} from 'lucide-react';
import type { HistoryItem } from '../types/fish';
import {
  buildSrt,
  buildVtt,
  formatBytes,
  formatTime,
  pcmToWavBlob,
  triggerBlobDownload,
} from '../lib/audioUtils';

interface WaveformPlayerProps {
  item: HistoryItem;
  autoPlay?: boolean;
}

export const WaveformPlayer: React.FC<WaveformPlayerProps> = ({ item, autoPlay = false }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [playableUrl, setPlayableUrl] = useState<string>('');
  const [wavBlobForPcm, setWavBlobForPcm] = useState<Blob | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(item.duration || 0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [muted, setMuted] = useState(false);

  // Load audio, wrap PCM if needed, and compute waveform peaks via Web Audio API
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(item.duration || 0);
    setPeaks([]);
    setWavBlobForPcm(null);

    const loadAudio = async () => {
      try {
        const res = await fetch(item.audioUrl);
        if (!res.ok) return;
        const arrayBuf = await res.arrayBuffer();
        if (cancelled) return;

        let decodeBuf: ArrayBuffer;
        if (item.format === 'pcm') {
          const wavBlob = pcmToWavBlob(arrayBuf, item.meta.sample_rate || 44100);
          setWavBlobForPcm(wavBlob);
          objectUrl = URL.createObjectURL(wavBlob);
          decodeBuf = await wavBlob.arrayBuffer();
        } else {
          const blob = new Blob([arrayBuf], { type: item.mimeType });
          objectUrl = URL.createObjectURL(blob);
          decodeBuf = arrayBuf.slice(0);
        }

        if (cancelled) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          return;
        }
        setPlayableUrl(objectUrl);

        // Decode waveform peaks
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          const audioBuffer = await ctx.decodeAudioData(decodeBuf.slice(0));
          const channelData = audioBuffer.getChannelData(0);
          const barCount = 96;
          const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
          const computed: number[] = [];
          let maxPeak = 0.01;
          for (let i = 0; i < barCount; i++) {
            let sum = 0;
            const start = i * blockSize;
            for (let j = 0; j < blockSize; j++) {
              const val = Math.abs(channelData[start + j] || 0);
              if (val > sum) sum = val;
            }
            if (sum > maxPeak) maxPeak = sum;
            computed.push(sum);
          }
          if (!cancelled) {
            setPeaks(computed.map((v) => Math.max(0.08, v / maxPeak)));
            if (audioBuffer.duration > 0) setDuration(audioBuffer.duration);
          }
          ctx.close().catch(() => {});
        } catch {
          // Fallback flat waveform if codec decode isn't supported by WebAudio
          if (!cancelled) {
            setPeaks(Array.from({ length: 80 }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.45))));
          }
        }
      } catch {
        if (!cancelled) setPlayableUrl(item.audioUrl);
      }
    };

    loadAudio();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id, item.audioUrl, item.format, item.mimeType, item.meta.sample_rate, item.duration]);

  // Draw waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barGap = 2;
    const barWidth = Math.max(2, (width - barGap * (peaks.length - 1)) / peaks.length);
    const isDark = document.documentElement.classList.contains('dark');

    peaks.forEach((amp, i) => {
      const x = i * (barWidth + barGap);
      const barH = Math.max(4, amp * (height - 8));
      const y = (height - barH) / 2;
      const ratio = i / peaks.length;

      ctx.fillStyle =
        ratio <= progress
          ? '#06b6d4' // cyan-500
          : isDark
          ? '#334155' // slate-700
          : '#cbd5e1'; // slate-300

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, 2);
      ctx.fill();
    });
  }, [peaks, currentTime, duration]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = loop;
    }
  }, [loop]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (autoPlay && playableUrl && audioRef.current) {
      audioRef.current.play().catch(() => {});
    }
  }, [autoPlay, playableUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const seekTo = (sec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, sec);
    setCurrentTime(audio.currentTime);
    if (audio.paused) {
      audio.play().catch(() => {});
    }
  };

  const activeSegmentIdx = useMemo(() => {
    if (!item.segments || item.segments.length === 0) return -1;
    return item.segments.findIndex(
      (seg) => currentTime >= seg.start - 0.03 && currentTime <= seg.end + 0.05
    );
  }, [item.segments, currentTime]);

  const handleDownloadSrt = () => {
    if (!item.segments) return;
    const srt = buildSrt(item.segments);
    triggerBlobDownload(new Blob([srt], { type: 'text/plain;charset=utf-8' }), `fish-${item.id}.srt`);
  };

  const handleDownloadVtt = () => {
    if (!item.segments) return;
    const vtt = buildVtt(item.segments);
    triggerBlobDownload(new Blob([vtt], { type: 'text/vtt;charset=utf-8' }), `fish-${item.id}.vtt`);
  };

  const handleDownloadJson = () => {
    if (!item.segments) return;
    const json = JSON.stringify({ duration: item.duration, segments: item.segments }, null, 2);
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), `fish-${item.id}-timestamps.json`);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-3.5 shadow-sm">
      <audio
        ref={audioRef}
        src={playableUrl || undefined}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
      />

      {/* Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md font-semibold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-mono">
            {item.meta.model}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {item.meta.voiceName}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase">
            {item.format} · {item.meta.sample_rate}Hz
          </span>
          <span className="text-slate-400 font-mono">
            {formatBytes(item.sizeBytes)} · {(item.elapsedMs / 1000).toFixed(2)}s 生成
          </span>
        </div>

        {/* Download buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={item.downloadUrl}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>下载 {item.format.toUpperCase()}</span>
          </a>
          {item.format === 'pcm' && wavBlobForPcm && (
            <button
              type="button"
              onClick={() => triggerBlobDownload(wavBlobForPcm, `fish-${item.id}.wav`)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Download className="w-3.5 h-3.5" />
              <span>WAV</span>
            </button>
          )}
          {item.segments && item.segments.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleDownloadSrt}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                title="导出 SRT 字幕文件"
              >
                <Subtitles className="w-3.5 h-3.5" />
                <span>SRT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadVtt}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                title="导出 WebVTT 字幕文件"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>VTT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono"
                title="导出原始时间戳 JSON"
              >
                JSON
              </button>
            </>
          )}
        </div>
      </div>

      {/* Player controls + Waveform */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!playableUrl}
          className="w-11 h-11 rounded-full bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 shadow-md shadow-cyan-500/20 transition-transform active:scale-95"
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="w-full h-14 cursor-pointer rounded-lg bg-slate-50 dark:bg-slate-950/60"
          />
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
            <span>{formatTime(currentTime)}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const rates = [0.75, 1, 1.25, 1.5, 2];
                  const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
                  setPlaybackRate(next);
                }}
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:text-cyan-600 dark:hover:text-cyan-400"
                title="点击切换播放倍速"
              >
                {playbackRate}x
              </button>
              <button
                type="button"
                onClick={() => setLoop((v) => !v)}
                className={`p-1 rounded ${
                  loop ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10' : 'hover:text-slate-700 dark:hover:text-slate-200'
                }`}
                title="循环播放"
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMuted((v) => !v)}
                className="p-1 rounded hover:text-slate-700 dark:hover:text-slate-200"
                title={muted ? '取消静音' : '静音'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Synchronized Karaoke Word Timestamps */}
      {item.segments && item.segments.length > 0 && (
        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Subtitles className="w-3.5 h-3.5 text-cyan-500" />
              词级同步时间戳（共 {item.segments.length} 个词元 · 点击任意词跳转播放）
            </span>
          </div>
          <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/60 dark:border-slate-800/80 leading-relaxed flex flex-wrap gap-1">
            {item.segments.map((seg, idx) => {
              const active = idx === activeSegmentIdx;
              return (
                <button
                  key={`${idx}-${seg.start}`}
                  type="button"
                  onClick={() => seekTo(seg.start)}
                  title={`${seg.start.toFixed(2)}s - ${seg.end.toFixed(2)}s`}
                  className={`px-1.5 py-0.5 rounded text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500 text-white font-semibold shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-700 dark:hover:text-cyan-300'
                  }`}
                >
                  {seg.text}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
