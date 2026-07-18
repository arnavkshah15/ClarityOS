import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ExcuseVectoring,
  formatExcuseError,
  labelDistortion,
} from '@/components/excuse-vectoring';
import { useHabitStore } from '@/store/habit-store';
import { ApiClientError } from '@/lib/api/client';

const analysisResponse = {
  mode: 'excuse_vector' as const,
  analysis: {
    originalText: 'just once',
    distortions: ['rationalization' as const, 'minimization' as const],
    reframes: ['One choice still shapes the next'],
    empathyMessage: 'It makes sense you want relief.',
    riskScore: 55,
  },
};

describe('labelDistortion / formatExcuseError', () => {
  it('labels and formats', () => {
    expect(labelDistortion('rationalization')).toBe('Rationalization');
    expect(labelDistortion('unknown_x')).toBe('unknown_x');
    expect(
      formatExcuseError(new ApiClientError('a', 1, 'NETWORK'))
    ).toBe('a');
    expect(formatExcuseError(new Error('e'))).toBe('e');
    expect(formatExcuseError(1)).toBe('Analysis failed');
  });
});

describe('ExcuseVectoring', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
  });

  it('has accessible form labels', () => {
    render(<ExcuseVectoring />);
    expect(
      screen.getByRole('heading', { name: /challenge excuses/i })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/excuse or rationalization text/i)
    ).toBeInTheDocument();
  });

  it('validates empty input', async () => {
    const user = userEvent.setup();
    render(<ExcuseVectoring interveneFn={jest.fn()} />);
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/please enter/i);
  });

  it('analyzes and displays distortions', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => analysisResponse);
    render(<ExcuseVectoring interveneFn={interveneFn} />);

    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'just once'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/it makes sense you want relief/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Rationalization')).toBeInTheDocument();
    expect(screen.getByLabelText(/risk score 55 out of 100/i)).toBeInTheDocument();
    expect(useHabitStore.getState().lastExcuseAnalysis?.riskScore).toBe(55);
  });

  it('shows API errors', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw new ApiClientError('parse failed', 502, 'PARSE_ERROR');
    });
    render(<ExcuseVectoring interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'x'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/parse failed/i);
    });
  });

  it('handles unexpected mode', async () => {
    const user = userEvent.setup();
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

    render(<ExcuseVectoring interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'x'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unexpected/i);
    });
  });

  it('handles generic Error', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw new Error('boom');
    });
    render(<ExcuseVectoring interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'x'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/boom/i);
    });
  });

  it('handles non-Error throw', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw null;
    });
    render(<ExcuseVectoring interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'x'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/analysis failed/i);
    });
  });

  it('labels known and falls back for unknown distortion codes', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => ({
      mode: 'excuse_vector' as const,
      analysis: {
        originalText: 'x',
        distortions: ['other' as const, 'custom_code' as never],
        reframes: ['reframe'],
        empathyMessage: 'empathy',
        riskScore: 1,
      },
    }));
    render(<ExcuseVectoring interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/excuse or rationalization text/i),
      'x'
    );
    await user.click(
      screen.getByRole('button', { name: /analyze excuse patterns/i })
    );
    await waitFor(() => {
      expect(screen.getByText(/other pattern/i)).toBeInTheDocument();
      expect(screen.getByText('custom_code')).toBeInTheDocument();
    });
  });
});
