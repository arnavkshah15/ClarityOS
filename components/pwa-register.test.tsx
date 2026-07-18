import { render, screen, waitFor } from '@testing-library/react';
import { PwaRegister, getServiceWorker } from '@/components/pwa-register';

describe('PwaRegister', () => {
  it('registers service worker and announces status', async () => {
    const register = jest.fn(async () => ({ scope: '/' }));
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register },
    });

    render(<PwaRegister />);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/offline use/i);
    });
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('announces error when registration fails', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        register: jest.fn(async () => {
          throw new Error('fail');
        }),
      },
    });

    render(<PwaRegister />);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/failed/i);
    });
  });

  it('no-ops when serviceWorker missing', () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    render(<PwaRegister />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('no-ops when register is not a function', () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      writable: true,
      value: { register: null },
    });
    render(<PwaRegister />);
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('getServiceWorker returns container when available', () => {
    expect(
      getServiceWorker({ serviceWorker: { register: jest.fn() } as never })
    ).toBeDefined();
    expect(getServiceWorker(null)).toBeUndefined();
    expect(getServiceWorker(undefined)).toBeUndefined();
    expect(getServiceWorker({})).toBeUndefined();
  });
});
