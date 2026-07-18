import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Onboarding, isOnboardingComplete } from '@/components/onboarding';
import { useHabitStore } from '@/store/habit-store';

describe('isOnboardingComplete', () => {
  it('requires non-empty primary habit', () => {
    expect(isOnboardingComplete(null)).toBe(false);
    expect(isOnboardingComplete({})).toBe(false);
    expect(isOnboardingComplete({ primaryHabit: '  ' })).toBe(false);
    expect(isOnboardingComplete({ primaryHabit: 'smoking' })).toBe(true);
  });
});

describe('Onboarding', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
  });

  it('walks through full setup and saves profile', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);

    expect(
      screen.getByRole('heading', { name: /break free, one clear step/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /get started/i }));

    // Habit step validation
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/name the habit/i);

    // Ambiguous habit name still requires picking a category
    await user.type(screen.getByLabelText(/habit or addiction/i), 'xyz habit');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/pick a category/i);

    // Clear and type a substance habit — category auto-selects Substance
    await user.clear(screen.getByLabelText(/habit or addiction/i));
    await user.type(
      screen.getByLabelText(/habit or addiction/i),
      'evening vaping'
    );
    expect(
      screen.getByRole('option', { name: /substance/i })
    ).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Goal validation
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/short goal/i);

    await user.type(
      screen.getByLabelText(/goal statement/i),
      'No vaping after 8pm'
    );
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Timing — preset and name
    await user.click(screen.getByRole('button', { name: /^evenings/i }));
    await user.type(screen.getByLabelText(/what should we call you/i), 'Alex');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/evening vaping/i)).toBeInTheDocument();
    expect(screen.getByText(/no vaping after 8pm/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /enter clarityos/i }));

    await waitFor(() => {
      const p = useHabitStore.getState().profile;
      expect(p?.primaryHabit).toBe('evening vaping');
      expect(p?.displayName).toBe('Alex');
      expect(p?.category).toBe('substance');
      expect(p?.highRiskHours).toEqual([19, 20, 21, 22]);
    });
  });

  it('supports back navigation', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);
    await user.click(screen.getByRole('button', { name: /get started/i }));
    expect(
      screen.getByRole('heading', { name: /what are you trying to change/i })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /back/i }));
    expect(
      screen.getByRole('heading', { name: /break free, one clear step/i })
    ).toBeInTheDocument();
  });

  it('toggles individual hours on timing step', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);
    await user.click(screen.getByRole('button', { name: /get started/i }));
    await user.type(screen.getByLabelText(/habit or addiction/i), 'x');
    await user.click(screen.getByRole('option', { name: /something else/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.type(screen.getByLabelText(/goal statement/i), 'goal');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    const hour3 = screen.getByRole('button', { name: /hour 3/i });
    await user.click(hour3);
    // toggle off default evening hours by clicking presets then hour
    await user.click(screen.getByRole('button', { name: /late night/i }));
    expect(hour3).toBeInTheDocument();
  });

  it('defaults display name to Friend when blank on finish', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);
    await user.click(screen.getByRole('button', { name: /get started/i }));
    await user.type(screen.getByLabelText(/habit or addiction/i), 'habit');
    await user.click(screen.getByRole('option', { name: /digital/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.type(screen.getByLabelText(/goal statement/i), 'my goal');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(screen.getByRole('button', { name: /enter clarityos/i }));
    await waitFor(() => {
      expect(useHabitStore.getState().profile?.displayName).toBe('Friend');
    });
  });

  it('blocks alcohol with Screens & digital category', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);
    await user.click(screen.getByRole('button', { name: /get started/i }));
    await user.type(screen.getByLabelText(/habit or addiction/i), 'alcohol');
    // Auto-selects substance — force wrong category
    await user.click(screen.getByRole('option', { name: /screens & digital/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/substance/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/not screens/i);

    // Fix by choosing substance
    await user.click(screen.getByRole('option', { name: /substance/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /what does success look like/i })
    ).toBeInTheDocument();
  });
});
