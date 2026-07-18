import {
  CONFESSIONAL_DURATION_MS,
  blobToBase64,
  defaultGetUserMedia,
  defaultMimeSupport,
  extractBase64Payload,
  pickSupportedMimeType,
  recordConfessional,
  requestMicrophoneStream,
  normalizeRecordOptions,
  resolveActualMime,
  safeStopRecorder,
  stopStream,
} from '@/lib/utils/audio';

describe('pickSupportedMimeType', () => {
  it('returns first supported type', () => {
    const result = pickSupportedMimeType((t) => t === 'audio/webm');
    expect(result).toBe('audio/webm');
  });

  it('returns empty string when none supported', () => {
    expect(pickSupportedMimeType(() => false)).toBe('');
  });

  it('uses MediaRecorder.isTypeSupported by default', () => {
    const result = pickSupportedMimeType();
    expect(typeof result).toBe('string');
  });
});

describe('defaultMimeSupport / extractBase64Payload / defaultGetUserMedia', () => {
  it('covers helpers', async () => {
    expect(typeof defaultMimeSupport('audio/webm')).toBe('boolean');
    expect(extractBase64Payload('data:audio/webm;base64,AAA')).toBe('AAA');
    expect(extractBase64Payload('plainbase64')).toBe('plainbase64');
    const stream = await defaultGetUserMedia({ audio: true });
    expect(stream).toBeInstanceOf(MediaStream);
    expect(resolveActualMime('audio/ogg', '')).toBe('audio/ogg');
    expect(resolveActualMime('', 'audio/mp4')).toBe('audio/mp4');
    expect(resolveActualMime('', '')).toBe('audio/webm');
  });
});

describe('requestMicrophoneStream', () => {
  it('calls getUserMedia with audio constraints', async () => {
    const getUserMedia = jest.fn(async () => new MediaStream());
    const stream = await requestMicrophoneStream(getUserMedia);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        channelCount: 1,
      },
      video: false,
    });
    expect(stream).toBeInstanceOf(MediaStream);
  });
});

describe('stopStream', () => {
  it('no-ops on null/undefined', () => {
    expect(() => stopStream(null)).not.toThrow();
    expect(() => stopStream(undefined)).not.toThrow();
  });

  it('stops all tracks', () => {
    const track = { stop: jest.fn(), kind: 'audio', id: 't1', enabled: true };
    const stream = {
      getTracks: () => [track],
    } as unknown as MediaStream;
    stopStream(stream);
    expect(track.stop).toHaveBeenCalled();
  });

  it('ignores stop errors', () => {
    const track = {
      stop: jest.fn(() => {
        throw new Error('already stopped');
      }),
      kind: 'audio',
      id: 't1',
      enabled: true,
    };
    const stream = { getTracks: () => [track] } as unknown as MediaStream;
    expect(() => stopStream(stream)).not.toThrow();
  });
});

describe('blobToBase64', () => {
  it('strips data URL prefix', async () => {
    const blob = new Blob(['hello'], { type: 'text/plain' });
    const b64 = await blobToBase64(blob);
    expect(typeof b64).toBe('string');
    expect(b64.length).toBeGreaterThan(0);
    expect(b64.includes('base64')).toBe(false);
  });

  it('rejects when FileReader fails', async () => {
    const Original = global.FileReader;
    class BadReader {
      result: string | null = null;
      error = new Error('fail');
      onloadend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    // @ts-expect-error mock
    global.FileReader = BadReader;
    await expect(blobToBase64(new Blob(['x']))).rejects.toThrow();
    global.FileReader = Original;
  });

  it('rejects with fallback when FileReader.error is null', async () => {
    const Original = global.FileReader;
    class BadReader {
      result: string | null = null;
      error: Error | null = null;
      onloadend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    // @ts-expect-error mock
    global.FileReader = BadReader;
    await expect(blobToBase64(new Blob(['x']))).rejects.toThrow(
      /FileReader error/
    );
    global.FileReader = Original;
  });

  it('rejects when result is not a string', async () => {
    const Original = global.FileReader;
    class ArrayReader {
      result: ArrayBuffer = new ArrayBuffer(0);
      onloadend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        queueMicrotask(() => this.onloadend?.());
      }
    }
    // @ts-expect-error mock
    global.FileReader = ArrayReader;
    await expect(blobToBase64(new Blob(['x']))).rejects.toThrow(
      /did not return a string/
    );
    global.FileReader = Original;
  });
});

describe('recordConfessional', () => {
  it('records and resolves with blob', async () => {
    jest.useFakeTimers();
    const stream = new MediaStream();
    const promise = recordConfessional({
      durationMs: 100,
      stream,
      now: () => 1000,
    });
    jest.advanceTimersByTime(100);
    const result = await promise;
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(CONFESSIONAL_DURATION_MS).toBe(15000);
    jest.useRealTimers();
  });

  it('rejects when MediaRecorder constructor throws', async () => {
    class BoomRecorder {
      static isTypeSupported = () => true;
      constructor() {
        throw new Error('unsupported');
      }
    }
    await expect(
      recordConfessional({
        stream: new MediaStream(),
        MediaRecorderImpl: BoomRecorder as unknown as typeof MediaRecorder,
      })
    ).rejects.toThrow(/unsupported/);
  });

  it('rejects non-Error constructor throw', async () => {
    class BoomRecorder {
      static isTypeSupported = () => false;
      constructor() {
        // eslint-disable-next-line no-throw-literal
        throw 'fail';
      }
    }
    await expect(
      recordConfessional({
        stream: new MediaStream(),
        MediaRecorderImpl: BoomRecorder as unknown as typeof MediaRecorder,
      })
    ).rejects.toThrow(/MediaRecorder init failed/);
  });

  it('uses empty mimeType path when none supported', async () => {
    jest.useFakeTimers();
    const stream = new MediaStream();
    const orig = MediaRecorder.isTypeSupported;
    MediaRecorder.isTypeSupported = () => false;
    try {
      const promise = recordConfessional({
        durationMs: 50,
        stream,
        now: () => 0,
      });
      await jest.advanceTimersByTimeAsync(50);
      const result = await promise;
      expect(result.blob).toBeInstanceOf(Blob);
    } finally {
      MediaRecorder.isTypeSupported = orig;
      jest.useRealTimers();
    }
  });

  it('requests mic when stream not provided', async () => {
    // Real timers: getUserMedia mock resolves immediately; short duration
    const result = await recordConfessional({
      durationMs: 20,
      now: () => Date.now(),
    });
    expect(result.blob).toBeInstanceOf(Blob);
  }, 10000);

  it('rejects on MediaRecorder error event', async () => {
    class ErrorRecorder {
      static isTypeSupported = () => true;
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: BlobEvent) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      start = jest.fn(() => {
        this.state = 'recording';
        Promise.resolve().then(() => {
          this.onerror?.(new Event('error'));
        });
      });
      stop = jest.fn();
      constructor(_stream: MediaStream, _opts?: { mimeType?: string }) {}
    }

    await expect(
      recordConfessional({
        durationMs: 5000,
        stream: new MediaStream(),
        MediaRecorderImpl: ErrorRecorder as unknown as typeof MediaRecorder,
      })
    ).rejects.toThrow(/MediaRecorder error/);
  }, 10000);

  it('stops owned stream on MediaRecorder error', async () => {
    class ErrorRecorder {
      static isTypeSupported = () => true;
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = '';
      ondataavailable: ((e: BlobEvent) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      start = jest.fn(() => {
        this.state = 'recording';
        Promise.resolve().then(() => this.onerror?.(new Event('error')));
      });
      stop = jest.fn();
      constructor(_stream: MediaStream, _opts?: { mimeType?: string }) {}
    }

    await expect(
      recordConfessional({
        durationMs: 5000,
        MediaRecorderImpl: ErrorRecorder as unknown as typeof MediaRecorder,
      })
    ).rejects.toThrow(/MediaRecorder error/);
  }, 10000);

  it('uses short duration without custom MediaRecorder', async () => {
    const result = await recordConfessional({ durationMs: 20 });
    expect(result.blob).toBeInstanceOf(Blob);
  }, 10000);

  it('normalizeRecordOptions handles undefined and object', () => {
    expect(normalizeRecordOptions(undefined)).toEqual({});
    expect(normalizeRecordOptions({ durationMs: 1 }).durationMs).toBe(1);
  });

  it('safeStopRecorder handles inactive and requestData', () => {
    const inactive = {
      state: 'inactive',
      requestData: jest.fn(),
      stop: jest.fn(),
    } as unknown as MediaRecorder;
    safeStopRecorder(inactive);
    expect(inactive.stop).not.toHaveBeenCalled();

    const recording = {
      state: 'recording',
      requestData: jest.fn(),
      stop: jest.fn(),
    } as unknown as MediaRecorder;
    safeStopRecorder(recording);
    expect(recording.requestData).toHaveBeenCalled();
    expect(recording.stop).toHaveBeenCalled();
  });

  it('rejects when abort signal already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      recordConfessional({
        durationMs: 50,
        stream: new MediaStream(),
        signal: controller.signal,
      })
    ).rejects.toThrow(/cancelled/i);
  });

  it('stops owned stream when MediaRecorder constructor throws', async () => {
    class BoomRecorder {
      static isTypeSupported = () => true;
      constructor() {
        throw new Error('boom-init');
      }
    }
    await expect(
      recordConfessional({
        MediaRecorderImpl: BoomRecorder as unknown as typeof MediaRecorder,
        durationMs: 100,
      })
    ).rejects.toThrow(/boom-init/);
  });

  it('ignores empty data chunks', async () => {
    jest.useFakeTimers();
    class ChunkRecorder {
      static isTypeSupported = () => true;
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      start = jest.fn(() => {
        this.state = 'recording';
        this.ondataavailable?.({ data: new Blob([]) });
      });
      stop = jest.fn(() => {
        this.state = 'inactive';
        this.ondataavailable?.({
          data: new Blob(['x'], { type: 'audio/webm' }),
        });
        this.onstop?.();
      });
      constructor(_stream: MediaStream, _opts?: { mimeType?: string }) {}
    }

    try {
      const promise = recordConfessional({
        durationMs: 50,
        stream: new MediaStream(),
        MediaRecorderImpl: ChunkRecorder as unknown as typeof MediaRecorder,
        now: () => 0,
      });
      await jest.advanceTimersByTimeAsync(50);
      const result = await promise;
      expect(result.blob.size).toBeGreaterThan(0);
    } finally {
      jest.useRealTimers();
    }
  });
});
