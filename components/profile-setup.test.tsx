import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProfileSetup } from '@/components/profile-setup';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

describe('ProfileSetup', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
    useHabitStore.getState().setProfile(
      createEmptyProfile({ primaryHabit: 'existing habit' })
    );
  });

  it('saves profile to store', async () => {
    const user = userEvent.setup();
    render(<ProfileSetup />);

    const name = screen.getByLabelText(/display name/i);
    const habit = screen.getByLabelText(/primary habit to change/i);
    await user.clear(name);
    await user.type(name, 'Jordan');
    await user.clear(habit);
    await user.type(habit, 'late-night snacking');
    await user.selectOptions(screen.getByLabelText(/habit category/i), 'food');
    await user.clear(screen.getByLabelText(/^goal statement$/i));
    await user.type(screen.getByLabelText(/^goal statement$/i), 'Eat earlier');
    await user.click(screen.getByRole('button', { name: /save changes|save profile/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/saved to your account/i);
    const profile = useHabitStore.getState().profile;
    expect(profile?.displayName).toBe('Jordan');
    expect(profile?.primaryHabit).toBe('late-night snacking');
    expect(profile?.category).toBe('food');
  });

  it('defaults display name to Friend when empty', async () => {
    const user = userEvent.setup();
    render(<ProfileSetup />);
    const name = screen.getByLabelText(/display name/i);
    await user.clear(name);
    // habit already set from store initial state in component useState
    // ensure habit field has value
    const habit = screen.getByLabelText(/primary habit to change/i);
    if (!(habit as HTMLInputElement).value) {
      await user.type(habit, 'scrolling');
    }
    await user.click(screen.getByRole('button', { name: /save changes|save profile/i }));
    expect(useHabitStore.getState().profile?.displayName).toBe('Friend');
  });

  it('can reset all local data after confirm', async () => {
    const user = userEvent.setup();
    render(<ProfileSetup />);
    await user.click(screen.getByRole('button', { name: /reset all data/i }));
    await user.click(screen.getByRole('button', { name: /yes, erase everything/i }));
    expect(useHabitStore.getState().profile).toBeNull();
  });

  it('cancels reset confirmation', async () => {
    const user = userEvent.setup();
    render(<ProfileSetup />);
    await user.click(screen.getByRole('button', { name: /reset all data/i }));
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(
      screen.getByRole('button', { name: /reset all data/i })
    ).toBeInTheDocument();
  });

  it('blocks alcohol + digital category on save', async () => {
    const user = userEvent.setup();
    render(<ProfileSetup />);
    const habit = screen.getByLabelText(/primary habit to change/i);
    await user.clear(habit);
    await user.type(habit, 'alcohol');
    // Auto-selected substance; force digital
    await user.selectOptions(screen.getByLabelText(/habit category/i), 'digital');
    await user.click(screen.getByRole('button', { name: /save changes|save profile/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/substance/i);
    expect(useHabitStore.getState().profile?.primaryHabit).toBe('existing habit');
  });
});
