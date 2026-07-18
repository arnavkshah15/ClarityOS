import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HomeDashboard } from '@/components/home-dashboard';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

// Prevent real network calls for the daily nudge fetch
beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 503,
    json: async () => ({ error: 'no api key', code: 'MISSING_API_KEY' }),
  }) as jest.Mock;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('HomeDashboard', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-18T15:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders personalized home and navigates tools', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    useHabitStore.getState().setProfile(
      createEmptyProfile({
        displayName: 'Riley',
        primaryHabit: 'doomscrolling',
        goalStatement: 'Less night phone',
        highRiskHours: [20, 21],
      })
    );
    const onNavigate = jest.fn();
    render(<HomeDashboard onNavigate={onNavigate} />);

    expect(screen.getByRole('heading', { name: /riley/i })).toBeInTheDocument();
    expect(screen.getByText(/doomscrolling/i)).toBeInTheDocument();
    expect(screen.getByText(/less night phone/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    );
    expect(onNavigate).toHaveBeenCalledWith('checkin');

    await user.click(screen.getByRole('button', { name: /review my plan/i }));
    expect(onNavigate).toHaveBeenCalledWith('plan');

    await user.click(screen.getByRole('button', { name: /urge check-in/i }));
    expect(onNavigate).toHaveBeenCalledWith('checkin');
  });

  it('shows high-risk banner when current hour matches', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    // Set highRiskHours to all hours to guarantee match regardless of local time
    const hours = Array.from({ length: 24 }, (_, i) => i);
    useHabitStore.getState().setProfile(
      createEmptyProfile({
        primaryHabit: 'x',
        highRiskHours: hours,
      })
    );
    const onNavigate = jest.fn();
    render(<HomeDashboard onNavigate={onNavigate} />);
    // getAllByRole because nudge loading state also has role="status"
    const statusEls = screen.getAllByRole('status');
    const riskBanner = statusEls.find((el) =>
      /high-risk hour/i.test(el.textContent ?? '')
    );
    expect(riskBanner).toBeDefined();
    await user.click(screen.getByRole('button', { name: /open pause moment/i }));
    expect(onNavigate).toHaveBeenCalledWith('pause');
  });

  it('shows setup hint when no primary habit', () => {
    useHabitStore.setState({ profile: null });
    render(<HomeDashboard onNavigate={jest.fn()} />);
    expect(screen.getByText(/finish setup/i)).toBeInTheDocument();
  });
});

