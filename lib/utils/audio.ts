/**
 * WebRTC / MediaRecorder helpers for 15-second urge confessionals.
 * All functions are isolated and mock-friendly for JSDOM tests.
 */

export const CONFESSIONAL_DURATION_MS = 15_000;
/** Extra grace after the target duration before we force-resolve. */
export const RECORDING_STOP_GRACE_MS = 2_000;

export const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
] as const;

/** Default MIME type probe used by pickSupportedMimeType. */
export function defaultMimeSupport(type: string): boolean {
  return (
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)
  );
}

/** Pick the first supported MediaRecorder MIME type. */
export function pickSupportedMimeType(
  isTypeSupported: (type: string) => boolean = defaultMimeSupport
): string {
  for (const type of PREFERRED_MIME_TYPES) {
    if (isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

/** Default getUserMedia binding (extracted for branch-free call sites). */
export function defaultGetUserMedia(
  constraints: MediaStreamConstraints
): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia(constraints);
}

/** Request microphone access — isolated for mocking. */
export async function requestMicrophoneStream(
  getUserMedia: (
    constraints: MediaStreamConstraints
  ) => Promise<MediaStream> = defaultGetUserMedia
): Promise<MediaStream> {
  return getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      channelCount: 1,
    },
    video: false,
  });
}

/** Stop all tracks on a stream (safe if already stopped). */
export function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  const tracks = stream.getTracks();
  for (const track of tracks) {
    try {
      track.stop();
    } catch {
      // ignore double-stop
    }
  }
}

/** Slice data-URL base64 payload after the comma, or return whole string. */
export function extractBase64Payload(dataUrlOrBase64: string): string {
  const comma = dataUrlOrBase64.indexOf(',');
  if (comma >= 0) {
    return dataUrlOrBase64.slice(comma + 1);
  }
  return dataUrlOrBase64;
}

/** Convert a Blob to base64 string (without data: prefix). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('FileReader did not return a string'));
        return;
      }
      resolve(extractBase64Payload(result));
    };
    reader.onerror = () => {
      reject(reader.error ? reader.error : new Error('FileReader error'));
    };
    reader.readAsDataURL(blob);
  });
}

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

export interface RecordConfessionalOptions {
  durationMs?: number;
  stream?: MediaStream;
  MediaRecorderImpl?: typeof MediaRecorder;
  now?: () => number;
  /** Optional abort signal to cancel mid-recording. */
  signal?: AbortSignal;
}

function resolveDuration(options: RecordConfessionalOptions): number {
  return typeof options.durationMs === 'number'
    ? options.durationMs
    : CONFESSIONAL_DURATION_MS;
}

function resolveRecorder(
  options: RecordConfessionalOptions
): typeof MediaRecorder {
  return options.MediaRecorderImpl
    ? options.MediaRecorderImpl
    : MediaRecorder;
}

function resolveNow(options: RecordConfessionalOptions): () => number {
  return options.now ? options.now : () => Date.now();
}

/** Prefer recorder mime, then negotiated type, then webm fallback. */
export function resolveActualMime(
  recorderMime: string | undefined,
  negotiatedMime: string
): string {
  if (recorderMime) return recorderMime;
  if (negotiatedMime) return negotiatedMime;
  return 'audio/webm';
}

/** Normalize optional options bag. */
export function normalizeRecordOptions(
  options?: RecordConfessionalOptions
): RecordConfessionalOptions {
  return options ? options : {};
}

/**
 * Safely stop a MediaRecorder — request final chunk first (browser quirks).
 */
export function safeStopRecorder(recorder: MediaRecorder): void {
  try {
    if (recorder.state === 'inactive') return;
    if (typeof recorder.requestData === 'function' && recorder.state === 'recording') {
      try {
        recorder.requestData();
      } catch {
        // some browsers throw if no data yet
      }
    }
    recorder.stop();
  } catch {
    // already stopped / invalid state
  }
}

/**
 * Records a fixed-length audio confessional then resolves with the blob.
 * Always settles (resolve or reject) so UI cannot stay locked forever.
 */
export async function recordConfessional(
  options?: RecordConfessionalOptions
): Promise<RecordingResult> {
  const opts = normalizeRecordOptions(options);
  const durationMs = resolveDuration(opts);
  const MediaRecorderImpl = resolveRecorder(opts);
  const now = resolveNow(opts);
  const signal = opts.signal;

  if (signal?.aborted) {
    throw new Error('Recording cancelled');
  }

  const ownedStream = !opts.stream;
  const stream = opts.stream
    ? opts.stream
    : await requestMicrophoneStream();
  const mimeType = pickSupportedMimeType();
  const start = now();

  return new Promise<RecordingResult>((resolve, reject) => {
    const chunks: BlobPart[] = [];
    let recorder: MediaRecorder;
    let settled = false;
    let cancelled = false;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    let forceTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (stopTimer) clearTimeout(stopTimer);
      if (forceTimer) clearTimeout(forceTimer);
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      if (ownedStream) stopStream(stream);
    };

    const settleResolve = (result: RecordingResult) => {
      if (settled || cancelled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const settleReject = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const finish = () => {
      if (cancelled) {
        settleReject(new Error('Recording cancelled'));
        return;
      }
      const actualMime = resolveActualMime(
        recorder?.mimeType,
        mimeType
      );
      const blob = new Blob(chunks, { type: actualMime });
      settleResolve({
        blob,
        mimeType: actualMime,
        durationMs: now() - start,
      });
    };

    const onAbort = () => {
      cancelled = true;
      // Stop if still active; onstop → finish() sees cancelled and rejects
      if (recorder && recorder.state !== 'inactive') {
        safeStopRecorder(recorder);
      }
      // If stop did not settle (already inactive / no onstop), reject here
      settleReject(new Error('Recording cancelled'));
    };

    try {
      if (mimeType) {
        recorder = new MediaRecorderImpl(stream, { mimeType });
      } else {
        recorder = new MediaRecorderImpl(stream);
      }
    } catch (err) {
      if (ownedStream) stopStream(stream);
      if (err instanceof Error) {
        settleReject(err);
      } else {
        settleReject(new Error('MediaRecorder init failed'));
      }
      return;
    }

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      settleReject(new Error('MediaRecorder error'));
    };

    recorder.onstop = () => {
      finish();
    };

    if (signal) {
      signal.addEventListener('abort', onAbort);
    }

    try {
      // timeslice helps some browsers emit chunks before stop
      recorder.start(250);
    } catch (err) {
      settleReject(
        err instanceof Error ? err : new Error('MediaRecorder start failed')
      );
      return;
    }

    // Stop at the target duration
    stopTimer = setTimeout(() => {
      safeStopRecorder(recorder);
    }, durationMs);

    // Force settle if onstop never fires (known browser edge case)
    forceTimer = setTimeout(() => {
      if (settled) return;
      safeStopRecorder(recorder);
      // If still not settled after stop attempt, finish with whatever we have
      setTimeout(() => {
        if (!settled) finish();
      }, 300);
    }, durationMs + RECORDING_STOP_GRACE_MS);
  });
}
