import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  GenerativeFriction,
  buildFrictionContext,
  formatFrictionError,
  isHighRiskHour,
  resolveHour,
  toProfilePayload,
} from '@/components/generative-friction';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';
import { ApiClientError } from '@/lib/api/client';

const frictionPayload = {
  mode: 'friction' as const,
  friction: {
    headline: 'Pause before the scroll',
    reflectionPrompt: 'What need is underneath?',
    delaySeconds: 2,
    alternativeActions: ['Drink water', 'Text a friend'],
    valuesReminder: 'You chose health',
  },
};

describe('isHighRiskHour', () => {
  it('returns false for empty windows', () => {
    expect(isHighRiskHour(20, undefined)).toBe(false);
    expect(isHighRiskHour(20, [])).toBe(false);
  });

  it('detects membership', () => {
    expect(isHighRiskHour(21, [20, 21])).toBe(true);
    expect(isHighRiskHour(9, [20, 21])).toBe(false);
  });
});

describe('formatFrictionError / resolveHour', () => {
  it('formats ApiClientError, Error, and unknown', () => {
    expect(
      formatFrictionError(new ApiClientError('api', 500, 'AI_FAILURE'))
    ).toBe('api');
    expect(formatFrictionError(new Error('err'))).toBe('err');
    expect(formatFrictionError(99)).toBe('Could not load friction prompt');
  });

  it('resolveHour uses override or system clock', () => {
    expect(resolveHour(5)).toBe(5);
    const h = resolveHour();
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThanOrEqual(23);
  });

  it('buildFrictionContext personalizes text', () => {
    expect(buildFrictionContext(null)).toMatch(/check-in/);
    expect(buildFrictionContext({})).toMatch(/check-in/);
    expect(buildFrictionContext({ primaryHabit: 'smoking' })).toMatch(
      /smoking/
    );
  });

  it('toProfilePayload maps null profile', () => {
    expect(toProfilePayload(null)).toBeUndefined();
    expect(toProfilePayload(createEmptyProfile())).toBeDefined();
  });
});

describe('GenerativeFriction', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
    useHabitStore.getState().setProfile(
      createEmptyProfile({ highRiskHours: [20, 21, 22] })
    );
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders nothing outside high-risk window without forceShow', () => {
    const { container } = render(
      <GenerativeFriction hourOverride={10} interveneFn={jest.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('loads and shows friction when forced', async () => {
    useHabitStore.getState().setProfile(
      createEmptyProfile({
        highRiskHours: [20],
        primaryHabit: 'doomscrolling',
      })
    );
    const interveneFn = jest.fn(async () => frictionPayload);
    render(
      <GenerativeFriction forceShow interveneFn={interveneFn} hourOverride={10} />
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /pause before the scroll/i })
      ).toBeInTheDocument();
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/you chose health/i)).toBeInTheDocument();
    expect(interveneFn).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringMatching(/doomscrolling/),
      })
    );
  });

  it('unlocks after delay and invokes callbacks', async () => {
    jest.useRealTimers();
    const user = userEvent.setup();
    const onContinue = jest.fn();
    const onAlternative = jest.fn();
    const shortFriction = {
      mode: 'friction' as const,
      friction: {
        ...frictionPayload.friction,
        delaySeconds: 1,
      },
    };
    const interveneFn = jest.fn(async () => shortFriction);

    render(
      <GenerativeFriction
        forceShow
        interveneFn={interveneFn}
        onContinue={onContinue}
        onAlternative={onAlternative}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/pause before the scroll/i)).toBeInTheDocument();
    });

    const continueBtn = screen.getByRole('button', {
      name: /continue after reflection/i,
    });
    expect(continueBtn).toBeDisabled();

    await waitFor(
      () => {
        expect(
          screen.getByRole('button', { name: /continue after reflection/i })
        ).not.toBeDisabled();
      },
      { timeout: 3000 }
    );

    await user.click(
      screen.getByRole('button', { name: /choose alternative: drink water/i })
    );
    expect(onAlternative).toHaveBeenCalledWith('Drink water');
    expect(screen.getByText(/choice noted/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /continue after reflection/i })
    );
    expect(onContinue).toHaveBeenCalled();
  });

  it('shows error and retry', async () => {
    jest.useRealTimers();
    const user = userEvent.setup();
    const interveneFn = jest
      .fn()
      .mockRejectedValueOnce(new ApiClientError('down', 502, 'AI_FAILURE'))
      .mockResolvedValueOnce(frictionPayload);

    render(<GenerativeFriction forceShow interveneFn={interveneFn} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/down/i);
    });

    await user.click(
      screen.getByRole('button', { name: /retry loading friction prompt/i })
    );

    await waitFor(() => {
      expect(screen.getByText(/pause before the scroll/i)).toBeInTheDocument();
    });
  });

  it('handles generic Error from intervene', async () => {
    jest.useRealTimers();
    const interveneFn = jest.fn(async () => {
      throw new Error('generic fail');
    });
    render(<GenerativeFriction forceShow interveneFn={interveneFn} />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/generic fail/i);
    });
  });

  it('handles non-Error throw from intervene', async () => {
    jest.useRealTimers();
    const interveneFn = jest.fn(async () => {
      throw 123;
    });
    render(<GenerativeFriction forceShow interveneFn={interveneFn} />);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /could not load friction/i
      );
    });
  });

  it('handles unexpected mode error', async () => {
    const interveneFn = jest.fn(async () => ({
      mode: 'urge_analysis',
      riskLevel: 'low',
      summary: 's',
      cbtExercise: {
        title: 't',
        instructions: 'i',
        durationMinutes: 1,
        technique: 'x',
      },
    })) as unknown as typeof import('@/lib/api/client').callIntervene;

    render(<GenerativeFriction forceShow interveneFn={interveneFn} />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unexpected/i);
    });
  });

  it('auto-loads in high risk hour', async () => {
    const interveneFn = jest.fn(async () => frictionPayload);
    render(
      <GenerativeFriction hourOverride={21} interveneFn={interveneFn} />
    );
    await waitFor(() => {
      expect(interveneFn).toHaveBeenCalled();
    });
  });

  it('uses system hour when hourOverride omitted', async () => {
    jest.useRealTimers();
    useHabitStore.getState().setProfile(
      createEmptyProfile({ highRiskHours: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23] })
    );
    const interveneFn = jest.fn(async () => frictionPayload);
    render(<GenerativeFriction interveneFn={interveneFn} />);
    await waitFor(() => {
      expect(interveneFn).toHaveBeenCalled();
    });
  });

  it('handles missing profile high-risk list', () => {
    useHabitStore.getState().resetAll();
    const { container } = render(
      <GenerativeFriction hourOverride={21} interveneFn={jest.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('seeds from lastFriction in the store', async () => {
    jest.useRealTimers();
    useHabitStore.getState().setLastFriction(frictionPayload.friction);
    const interveneFn = jest.fn();
    render(
      <GenerativeFriction forceShow interveneFn={interveneFn} hourOverride={10} />
    );
    // Already has friction — should not auto-fetch
    expect(
      await screen.findByText(/pause before the scroll/i)
    ).toBeInTheDocument();
    expect(interveneFn).not.toHaveBeenCalled();
  });
});
