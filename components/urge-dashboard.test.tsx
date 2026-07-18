import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  UrgeDashboard,
  buildUrgeContextText,
  formatUrgeError,
  shouldAbort,
  tickSecondsLeft,
} from '@/components/urge-dashboard';
import { useHabitStore } from '@/store/habit-store';
import type { InterveneResponse } from '@/types/habit';
import { ApiClientError } from '@/lib/api/client';

const urgeResponse: InterveneResponse = {
  mode: 'urge_analysis',
  riskLevel: 'moderate',
  summary: 'You are handling this well.',
  cbtExercise: {
    title: 'Box breathing',
    instructions: 'Breathe slowly',
    durationMinutes: 3,
    technique: 'breathing',
  },
};

describe('formatUrgeError / tickSecondsLeft / buildUrgeContextText', () => {
  it('covers all branches', () => {
    expect(
      formatUrgeError(new ApiClientError('a', 1, 'NETWORK'), 'f')
    ).toBe('a');
    expect(formatUrgeError(new Error('e'), 'f')).toBe('e');
    expect(formatUrgeError('x', 'fallback')).toBe('fallback');
    expect(tickSecondsLeft(0)).toBe(0);
    expect(tickSecondsLeft(3)).toBe(2);
    expect(shouldAbort(true)).toBe(true);
    expect(shouldAbort(false)).toBe(false);
    expect(buildUrgeContextText('', true)).toMatch(/resisting/i);
    expect(buildUrgeContextText('stress', false)).toMatch(/slipped/i);
    expect(buildUrgeContextText('stress', false)).toMatch(/stress/);
  });
});

describe('UrgeDashboard', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
    useHabitStore.getState().hydrate();
  });

  it('renders accessible structure', () => {
    render(<UrgeDashboard />);
    expect(
      screen.getByRole('heading', { name: /urge check-in/i })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/urge intensity from 1 to 10/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /log urge without audio/i })
    ).toBeInTheDocument();
  });

  it('logs without audio and shows CBT exercise', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => urgeResponse);

    render(<UrgeDashboard interveneFn={interveneFn} />);

    await user.type(
      screen.getByLabelText(/optional notes about your urge/i),
      'stress'
    );
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));

    await waitFor(() => {
      expect(screen.getByText(/box breathing/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/risk level: moderate/i)).toBeInTheDocument();
    expect(useHabitStore.getState().logs).toHaveLength(1);
    expect(useHabitStore.getState().logs[0].hasAudio).toBe(false);
    expect(interveneFn).toHaveBeenCalledWith(
      expect.objectContaining({
        resisted: true,
        text: expect.stringMatching(/resisting/i),
      })
    );
  });

  it('sends slipped outcome when user marks slip', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => urgeResponse);
    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByText(/i slipped/i));
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));
    await waitFor(() => {
      expect(interveneFn).toHaveBeenCalledWith(
        expect.objectContaining({
          resisted: false,
          text: expect.stringMatching(/slipped/i),
        })
      );
    });
  });

  it('unlocks UI after cancel recording', async () => {
    const user = userEvent.setup();
    let rejectRecord: (e: Error) => void = () => undefined;
    const recordFn = jest.fn(
      () =>
        new Promise<never>((_, reject) => {
          rejectRecord = reject;
        })
    );
    render(<UrgeDashboard durationMs={5000} recordFn={recordFn} />);
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );
    expect(screen.getByRole('button', { name: /cancel recording/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel recording/i }));
    // Simulate abort rejection from recordFn
    rejectRecord(new Error('Recording cancelled'));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /log urge without audio/i })
      ).not.toBeDisabled();
    });
  });

  it('continues without audio when blob is empty', async () => {
    const user = userEvent.setup();
    const recordFn = jest.fn(async () => ({
      blob: new Blob([]),
      mimeType: 'audio/webm',
      durationMs: 50,
    }));
    const interveneFn = jest.fn(async () => urgeResponse);
    render(
      <UrgeDashboard durationMs={10} recordFn={recordFn} interveneFn={interveneFn} />
    );
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );
    await waitFor(() => {
      expect(screen.getByText(/box breathing/i)).toBeInTheDocument();
    });
    expect(interveneFn).toHaveBeenCalledWith(
      expect.objectContaining({
        audioBase64: undefined,
        resisted: true,
      })
    );
    expect(useHabitStore.getState().logs[0].hasAudio).toBe(false);
  });

  it('starts a new check-in from success state', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => urgeResponse);
    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /start a new check-in/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /start a new check-in/i }));
    expect(screen.queryByText(/box breathing/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /log urge without audio/i })
    ).not.toBeDisabled();
  });

  it('try again after error unlocks controls', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw new Error('network down');
    });
    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/network down/i);
    });
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('records confessional via injectable recordFn', async () => {
    const user = userEvent.setup();
    const recordFn = jest.fn(async () => ({
      blob: new Blob(['audio'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      durationMs: 100,
    }));
    const interveneFn = jest.fn(async () => urgeResponse);

    render(
      <UrgeDashboard
        durationMs={50}
        recordFn={recordFn}
        interveneFn={interveneFn}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/you are handling this well/i)).toBeInTheDocument();
    });
    expect(recordFn).toHaveBeenCalled();
    expect(interveneFn).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'urge_analysis',
        audioBase64: expect.any(String),
      })
    );
    expect(useHabitStore.getState().logs[0].hasAudio).toBe(true);
  });

  it('shows crisis alert for crisis risk', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => ({
      ...urgeResponse,
      riskLevel: 'crisis' as const,
      summary: 'Please get help',
    }));

    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/emergency/i);
    });
  });

  it('shows error on ApiClientError', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw new ApiClientError('key missing', 503, 'MISSING_API_KEY');
    });

    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/key missing/i);
    });
  });

  it('shows error on unexpected mode', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => ({
      mode: 'friction',
      friction: {
        headline: 'x',
        reflectionPrompt: 'y',
        delaySeconds: 1,
        alternativeActions: [],
        valuesReminder: 'z',
      },
    })) as unknown as typeof import('@/lib/api/client').callIntervene;

    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unexpected/i);
    });
  });

  it('shows error when recording fails', async () => {
    const user = userEvent.setup();
    const recordFn = jest.fn(async () => {
      throw new Error('mic denied');
    });

    render(<UrgeDashboard durationMs={10} recordFn={recordFn} />);
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/mic denied/i);
    });
  });

  it('toggles resisted radio', async () => {
    const user = userEvent.setup();
    render(<UrgeDashboard interveneFn={jest.fn(async () => urgeResponse)} />);
    await user.click(screen.getByText(/i slipped/i));
    expect(screen.getByRole('radio', { name: /i slipped/i })).toBeChecked();
    await user.click(screen.getByText(/i resisted/i));
    expect(
      screen.getByRole('radio', { name: /i resisted/i })
    ).toBeChecked();
  });

  it('adjusts intensity slider', async () => {
    const user = userEvent.setup();
    render(<UrgeDashboard />);
    const slider = screen.getByLabelText(/urge intensity from 1 to 10/i);
    await user.click(slider);
    // Fire change event directly for range input coverage
    slider.focus();
    await user.keyboard('{ArrowRight}');
    expect(slider).toHaveAttribute('aria-valuenow');
  });

  it('handles non-Error throw from intervene', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw 'string-error';
    });
    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/analysis failed/i);
    });
  });

  it('handles unexpected mode from recording path', async () => {
    const user = userEvent.setup();
    const recordFn = jest.fn(async () => ({
      blob: new Blob(['audio'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      durationMs: 50,
    }));
    const interveneFn = jest.fn(async () => ({
      mode: 'friction',
      friction: {
        headline: 'h',
        reflectionPrompt: 'r',
        delaySeconds: 1,
        alternativeActions: [],
        valuesReminder: 'v',
      },
    })) as unknown as typeof import('@/lib/api/client').callIntervene;

    render(
      <UrgeDashboard durationMs={10} recordFn={recordFn} interveneFn={interveneFn} />
    );
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unexpected/i);
    });
  });

  it('handles non-Error from recording path', async () => {
    const user = userEvent.setup();
    const recordFn = jest.fn(async () => {
      throw 42;
    });
    render(<UrgeDashboard durationMs={10} recordFn={recordFn} />);
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /recording or analysis failed/i
      );
    });
  });

  it('logs with resisted false and empty notes', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => urgeResponse);
    render(<UrgeDashboard interveneFn={interveneFn} />);
    await user.click(screen.getByText(/i slipped/i));
    await user.click(screen.getByRole('button', { name: /log urge without audio/i }));
    await waitFor(() => {
      expect(useHabitStore.getState().logs[0].resisted).toBe(false);
    });
    expect(interveneFn).toHaveBeenCalledWith(
      expect.objectContaining({
        resisted: false,
        text: expect.stringMatching(/slipped/i),
      })
    );
  });

  it('changes intensity via input event', async () => {
    render(<UrgeDashboard />);
    const slider = screen.getByLabelText(/urge intensity from 1 to 10/i);
    // Direct change covers onChange branch
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(slider, { target: { value: '9' } });
    expect(slider).toHaveValue('9');
  });

  it('ignores results after unmount (abort path)', async () => {
    let resolveRecord: (v: {
      blob: Blob;
      mimeType: string;
      durationMs: number;
    }) => void = () => undefined;
    const recordFn = jest.fn(
      () =>
        new Promise<{ blob: Blob; mimeType: string; durationMs: number }>(
          (resolve) => {
            resolveRecord = resolve;
          }
        )
    );
    const interveneFn = jest.fn(async () => urgeResponse);
    const { unmount } = render(
      <UrgeDashboard
        durationMs={50}
        recordFn={recordFn}
        interveneFn={interveneFn}
      />
    );
    const user = userEvent.setup();
    await user.click(
      screen.getByRole('button', { name: /start 15 second audio confessional/i })
    );
    unmount();
    resolveRecord({
      blob: new Blob(['a'], { type: 'audio/webm' }),
      mimeType: 'audio/webm',
      durationMs: 50,
    });
    // Allow microtasks to flush without throwing
    await new Promise((r) => setTimeout(r, 20));
    expect(interveneFn).not.toHaveBeenCalled();
  });
});
