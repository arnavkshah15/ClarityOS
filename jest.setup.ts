import '@testing-library/jest-dom';

/**
 * Global WebRTC / MediaDevices mocks for JSDOM.
 * Guard window access so node-environment API route tests can load this setup file.
 */

const g = globalThis as typeof globalThis & {
  window?: Window & typeof globalThis;
  navigator?: Navigator;
};

class MockMediaStreamTrack {
  kind = 'audio';
  id = 'mock-track-id';
  enabled = true;
  stop = jest.fn();
}

class MockMediaStream {
  private tracks: MockMediaStreamTrack[];

  constructor(tracks: MockMediaStreamTrack[] = [new MockMediaStreamTrack()]) {
    this.tracks = tracks;
  }

  getTracks() {
    return this.tracks;
  }

  getAudioTracks() {
    return this.tracks.filter((t) => t.kind === 'audio');
  }
}

class MockMediaRecorder {
  static isTypeSupported = jest.fn(() => true);

  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  mimeType: string;

  constructor(_stream: MockMediaStream, options?: { mimeType?: string }) {
    this.mimeType = options?.mimeType ?? 'audio/webm';
  }

  start = jest.fn(() => {
    this.state = 'recording';
  });

  stop = jest.fn(() => {
    this.state = 'inactive';
    if (this.ondataavailable) {
      this.ondataavailable({
        data: new Blob(['mock-audio'], { type: this.mimeType }),
      });
    }
    if (this.onstop) {
      this.onstop();
    }
  });
}

(global as unknown as { MediaRecorder: typeof MockMediaRecorder }).MediaRecorder =
  MockMediaRecorder;
(global as unknown as { MediaStream: typeof MockMediaStream }).MediaStream =
  MockMediaStream;

if (typeof g.window !== 'undefined') {
  Object.defineProperty(g.navigator ?? g.window.navigator, 'mediaDevices', {
    writable: true,
    configurable: true,
    value: {
      getUserMedia: jest.fn(async () => new MockMediaStream()),
    },
  });

  const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: jest.fn((key: string) => store[key] ?? null),
      setItem: jest.fn((key: string, value: string) => {
        store[key] = String(value);
      }),
      removeItem: jest.fn((key: string) => {
        delete store[key];
      }),
      clear: jest.fn(() => {
        store = {};
      }),
      get length() {
        return Object.keys(store).length;
      },
      key: jest.fn((i: number) => Object.keys(store)[i] ?? null),
    };
  })();

  Object.defineProperty(g.window, 'localStorage', {
    writable: true,
    value: localStorageMock,
  });

  Object.defineProperty(g.window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });

  Object.defineProperty(g.window.navigator, 'serviceWorker', {
    writable: true,
    configurable: true,
    value: {
      register: jest.fn(async () => ({ scope: '/' })),
    },
  });
}

export { MockMediaStream, MockMediaStreamTrack, MockMediaRecorder };
