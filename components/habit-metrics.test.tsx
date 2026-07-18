import { render, screen } from '@testing-library/react';
import {
  HabitMetricsPanel,
  buildMetricCards,
  hasPrimaryHabit,
  resolveTierLabel,
} from '@/components/habit-metrics';
import { useHabitStore } from '@/store/habit-store';
import { createDefaultMetrics, createEmptyProfile } from '@/types/habit';

describe('metric pure helpers', () => {
  it('resolveTierLabel / hasPrimaryHabit / buildMetricCards', () => {
    expect(resolveTierLabel(null)).toBe('—');
    expect(resolveTierLabel(createEmptyProfile({ currentTier: 2 }))).toBe('2');
    expect(hasPrimaryHabit(null)).toBe(false);
    expect(hasPrimaryHabit(createEmptyProfile({ primaryHabit: '' }))).toBe(
      false
    );
    expect(
      hasPrimaryHabit(createEmptyProfile({ primaryHabit: 'x' }))
    ).toBe(true);
    const cards = buildMetricCards(createDefaultMetrics(), null);
    expect(cards).toHaveLength(4);
  });
});

describe('HabitMetricsPanel', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
  });

  it('shows setup hint without profile habit', () => {
    render(<HabitMetricsPanel />);
    expect(screen.getByText(/set up your profile/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/habit metrics/i)).toBeInTheDocument();
  });

  it('shows tracking label and metrics when profile set', () => {
    useHabitStore.getState().setProfile(
      createEmptyProfile({ primaryHabit: 'doomscrolling', currentTier: 2 })
    );
    useHabitStore.getState().addLog({
      intensity: 6,
      hasAudio: false,
      resisted: true,
    });
    render(<HabitMetricsPanel />);
    expect(screen.getByText(/doomscrolling/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/resisted: 1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/tier: 2/i)).toBeInTheDocument();
  });
});
