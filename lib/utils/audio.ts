/**
 * WebRTC / MediaRecorder helpers for 15-second urge confessionals.
 * All functions are isolated and mock-friendly for JSDOM tests.
 */

export const CONFESSIONAL_DURATION_MS = 15_000;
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

/**
 * Records a fixed-length audio confessional then resolves with the blob.
 * Uses MediaRecorder; timers are injectable for deterministic tests.
 */
/** Normalize optional options bag. */
export function normalizeRecordOptions(
  options?: RecordConfessionalOptions
): RecordConfessionalOptions {
  return options ? options : {};
}

export async function recordConfessional(
  options?: RecordConfessionalOptions
): Promise<RecordingResult> {
  const opts = normalizeRecordOptions(options);
  const durationMs = resolveDuration(opts);
  const MediaRecorderImpl = resolveRecorder(opts);
  const now = resolveNow(opts);

  const ownedStream = !opts.stream;
  const stream = opts.stream
    ? opts.stream
    : await requestMicrophoneStream();
  const mimeType = pickSupportedMimeType();
  const start = now();

  return new Promise<RecordingResult>((resolve, reject) => {
    const chunks: BlobPart[] = [];
    let recorder: MediaRecorder;

    try {
      if (mimeType) {
        recorder = new MediaRecorderImpl(stream, { mimeType });
      } else {
        recorder = new MediaRecorderImpl(stream);
      }
    } catch (err) {
      if (ownedStream) {
        stopStream(stream);
      }
      if (err instanceof Error) {
        reject(err);
      } else {
        reject(new Error('MediaRecorder init failed'));
      }
      return;
    }

    const actualMime = resolveActualMime(recorder.mimeType, mimeType);

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (ownedStream) {
        stopStream(stream);
      }
      reject(new Error('MediaRecorder error'));
    };

    recorder.onstop = () => {
      if (ownedStream) {
        stopStream(stream);
      }
      const blob = new Blob(chunks, { type: actualMime });
      resolve({
        blob,
        mimeType: actualMime,
        durationMs: now() - start,
      });
    };

    recorder.start(250);

    setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, durationMs);
  });
}
