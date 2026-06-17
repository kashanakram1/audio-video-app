"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaType } from "@/lib/types";
import { maxBytesFor, formatBytes } from "@/lib/media";

export interface CapturedMedia {
  blob: Blob;
  mimeType: string;
  mediaType: MediaType;
  captureMethod: "record" | "upload";
  durationSeconds: number | null;
  previewUrl: string;
  sizeBytes: number;
}

const MAX_RECORD_SECONDS = 180;

function pickRecorderMime(mediaType: MediaType): string | undefined {
  const candidates =
    mediaType === "video"
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]
      : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  const supported = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported;
  if (!supported) return undefined;
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return undefined;
}

/** Best-effort duration probe for uploaded files (record path tracks its own). */
function probeDuration(blob: Blob, mediaType: MediaType): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement(mediaType === "video" ? "video" : "audio");
    const url = URL.createObjectURL(blob);
    const done = (val: number | null) => {
      URL.revokeObjectURL(url);
      resolve(val);
    };
    const timer = setTimeout(() => done(null), 4000);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      clearTimeout(timer);
      const d = el.duration;
      done(Number.isFinite(d) && d > 0 ? Math.round(d) : null);
    };
    el.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    el.src = url;
  });
}

type Phase = "idle" | "requesting" | "recording" | "preview" | "error";

export function MediaCapture({
  onChange,
  disabled,
}: {
  onChange: (media: CapturedMedia | null) => void;
  disabled?: boolean;
}) {
  const [mediaType, setMediaType] = useState<MediaType>("video");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [captured, setCaptured] = useState<CapturedMedia | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Mirror elapsed seconds in a ref so the recorder.onstop closure reads the latest value.
  const elapsedRef = useRef(0);

  // Start as `true` so the server render and first client render match; the real
  // capability is detected on mount (below) to avoid a hydration mismatch.
  const [recordingSupported, setRecordingSupported] = useState(true);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    stopTracks();
    recorderRef.current = null;
    chunksRef.current = [];
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setCaptured(null);
    setElapsed(0);
    setError(null);
    setPhase("idle");
    onChange(null);
  }, [clearTimer, stopTracks, onChange]);

  // Detect in-browser recording support after mount (browser-only APIs).
  useEffect(() => {
    setRecordingSupported(
      typeof navigator !== "undefined" &&
        !!navigator.mediaDevices?.getUserMedia &&
        typeof MediaRecorder !== "undefined",
    );
  }, []);

  // Clean up on unmount.
  useEffect(() => {
    return () => {
      clearTimer();
      stopTracks();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, [clearTimer, stopTracks]);

  // Attach the live camera stream once the recording UI (and its <video>) is
  // mounted — the element doesn't exist yet while getUserMedia is resolving.
  useEffect(() => {
    if (phase === "recording" && mediaType === "video" && liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [phase, mediaType]);

  function switchType(next: MediaType) {
    if (next === mediaType) return;
    reset();
    setMediaType(next);
  }

  const finalize = useCallback(
    async (blob: Blob, mimeType: string, method: "record" | "upload", knownDuration: number | null) => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const previewUrl = URL.createObjectURL(blob);
      previewUrlRef.current = previewUrl;
      const duration = knownDuration ?? (await probeDuration(blob, mediaType));
      const media: CapturedMedia = {
        blob,
        mimeType,
        mediaType,
        captureMethod: method,
        durationSeconds: duration,
        previewUrl,
        sizeBytes: blob.size,
      };
      setCaptured(media);
      setPhase("preview");
      onChange(media);
    },
    [mediaType, onChange],
  );

  async function startRecording() {
    setError(null);
    setPhase("requesting");
    try {
      const constraints: MediaStreamConstraints =
        mediaType === "video"
          ? { video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true }
          : { audio: true };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      // The live <video> is attached by the effect once the recording UI mounts.

      const mime = pickRecorderMime(mediaType);
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        clearTimer();
        const type = recorder.mimeType || mime || (mediaType === "video" ? "video/webm" : "audio/webm");
        const blob = new Blob(chunksRef.current, { type });
        stopTracks();
        const seconds = elapsedRef.current;
        void finalize(blob, blob.type || type, "record", seconds > 0 ? seconds : null);
      };

      recorder.start();
      setElapsed(0);
      elapsedRef.current = 0;
      setPhase("recording");
      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= MAX_RECORD_SECONDS) stopRecording();
      }, 1000);
    } catch (err) {
      const name = (err as { name?: string })?.name;
      stopTracks();
      setPhase("error");
      setError(
        name === "NotAllowedError"
          ? "Camera/microphone permission was denied. Allow access in your browser, or upload a file instead."
          : name === "NotFoundError"
            ? "No camera/microphone found. Please upload a file instead."
            : "Could not start recording. Please upload a file instead.",
      );
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    setError(null);

    const isRightType = mediaType === "video" ? file.type.startsWith("video/") : file.type.startsWith("audio/");
    if (!isRightType) {
      setPhase("error");
      setError(`Please choose a ${mediaType} file.`);
      return;
    }
    const max = maxBytesFor(mediaType);
    if (file.size > max) {
      setPhase("error");
      setError(`That file is ${formatBytes(file.size)}. Max for ${mediaType} is ${formatBytes(max)}.`);
      return;
    }
    await finalize(file, file.type || (mediaType === "video" ? "video/mp4" : "audio/mpeg"), "upload", null);
  }

  const mm = Math.floor(elapsed / 60);
  const ss = (elapsed % 60).toString().padStart(2, "0");
  const inGuidance = elapsed >= 30 && elapsed <= 90;

  return (
    <div className="rounded-card border border-line bg-white p-4 sm:p-5">
      {/* Media-type toggle */}
      <div className="mb-4 inline-flex rounded-lg bg-cloud p-1" role="tablist" aria-label="Media type">
        {(["video", "audio"] as MediaType[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={mediaType === t}
            disabled={disabled || phase === "recording" || phase === "requesting"}
            onClick={() => switchType(t)}
            className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition-colors disabled:opacity-50 ${
              mediaType === t ? "bg-white text-navy shadow-sm" : "text-navy-soft hover:text-navy"
            }`}
          >
            {t === "video" ? "🎥" : "🎙️"} {t}
          </button>
        ))}
      </div>

      {/* IDLE / ERROR — choose record or upload */}
      {(phase === "idle" || phase === "error" || phase === "requesting") && (
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={disabled || !recordingSupported || phase === "requesting"}
              onClick={startRecording}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-cloud px-4 py-8 text-center transition-colors hover:border-brand hover:bg-brand-light disabled:cursor-not-allowed disabled:opacity-50 focus-brand"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white text-lg">
                {mediaType === "video" ? "🎥" : "🎙️"}
              </span>
              <span className="font-semibold text-navy">
                {phase === "requesting" ? "Starting…" : `Record ${mediaType}`}
              </span>
              <span className="text-xs text-navy-soft">In your browser</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-cloud px-4 py-8 text-center transition-colors hover:border-brand hover:bg-brand-light disabled:cursor-not-allowed disabled:opacity-50 focus-brand"
            >
              <span className="grid h-11 w-11 place-items-center rounded-full bg-navy text-white text-lg">⬆️</span>
              <span className="font-semibold text-navy">Upload {mediaType}</span>
              <span className="text-xs text-navy-soft">From this device</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={mediaType === "video" ? "video/*" : "audio/*"}
            className="hidden"
            onChange={onFileSelected}
          />

          {!recordingSupported && (
            <p className="mt-3 text-xs text-navy-soft">
              In-browser recording isn’t supported here — please use Upload.
            </p>
          )}
          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}
        </div>
      )}

      {/* RECORDING */}
      {phase === "recording" && (
        <div>
          {mediaType === "video" ? (
            <video
              ref={liveVideoRef}
              autoPlay
              muted
              playsInline
              className="aspect-video w-full rounded-xl bg-navy object-cover"
            />
          ) : (
            <div className="flex h-32 items-center justify-center rounded-xl bg-navy">
              <span className="animate-pulse text-4xl">🎙️</span>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-navy">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              Recording {mm}:{ss}
              <span className={inGuidance ? "text-emerald-600" : "text-navy-soft"}>
                {inGuidance ? "· great length" : "· aim for 30–90s"}
              </span>
            </span>
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-brand"
            >
              ⏹ Stop
            </button>
          </div>
        </div>
      )}

      {/* PREVIEW */}
      {phase === "preview" && captured && (
        <div>
          {captured.mediaType === "video" ? (
            <video src={captured.previewUrl} controls playsInline className="aspect-video w-full rounded-xl bg-navy" />
          ) : (
            <audio src={captured.previewUrl} controls className="w-full" />
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-navy-soft">
              {captured.captureMethod === "record" ? "Recorded" : "Uploaded"} · {formatBytes(captured.sizeBytes)}
              {captured.durationSeconds ? ` · ${captured.durationSeconds}s` : ""}
            </span>
            <button
              type="button"
              onClick={reset}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-navy transition-colors hover:border-brand hover:text-brand disabled:opacity-50 focus-brand"
            >
              ↺ Use a different one
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
