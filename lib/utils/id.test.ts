import { createId } from '@/lib/utils/id';

describe('createId', () => {
  it('uses crypto.randomUUID when available', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        randomUUID: () => '123e4567-e89b-12d3-a456-426614174000',
      },
    });
    expect(createId('log')).toBe(
      'log_123e4567-e89b-12d3-a456-426614174000'
    );
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalDescriptor);
    }
  });

  it('falls back when randomUUID missing', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {},
    });
    const id = createId('x');
    expect(id.startsWith('x_')).toBe(true);
    expect(id.length).toBeGreaterThan(4);
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalDescriptor);
    }
  });

  it('falls back when crypto is undefined', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: undefined,
    });
    const id = createId('z');
    expect(id.startsWith('z_')).toBe(true);
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalDescriptor);
    }
  });

  it('defaults prefix', () => {
    const id = createId();
    expect(id.startsWith('id_')).toBe(true);
  });
});
