import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HomeDashboard } from '@/components/home-dashboard';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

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
    // 15:00 UTC may map to different local hour — set highRiskHours to all hours
    const hours = Array.from({ length: 24 }, (_, i) => i);
    useHabitStore.getState().setProfile(
      createEmptyProfile({
        primaryHabit: 'x',
        highRiskHours: hours,
      })
    );
    const onNavigate = jest.fn();
    render(<HomeDashboard onNavigate={onNavigate} />);
    expect(screen.getByRole('status')).toHaveTextContent(/high-risk hour/i);
    await user.click(screen.getByRole('button', { name: /open pause moment/i }));
    expect(onNavigate).toHaveBeenCalledWith('pause');
  });

  it('shows setup hint when no primary habit', () => {
    useHabitStore.setState({ profile: null });
    render(<HomeDashboard onNavigate={jest.fn()} />);
    expect(screen.getByText(/finish setup/i)).toBeInTheDocument();
  });
});
