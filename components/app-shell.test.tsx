import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '@/components/app-shell';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';

jest.mock('@/components/urge-dashboard', () => ({
  UrgeDashboard: () => <div>UrgeDashboardMock</div>,
}));
jest.mock('@/components/generative-friction', () => ({
  GenerativeFriction: ({
    onContinue,
    onAlternative,
  }: {
    onContinue?: () => void;
    onAlternative?: (action: string) => void;
  }) => (
    <div>
      FrictionMock
      <button type="button" onClick={onContinue}>
        mock-continue
      </button>
      <button type="button" onClick={() => onAlternative?.('walk')}>
        mock-alternative
      </button>
    </div>
  ),
}));
jest.mock('@/components/excuse-vectoring', () => ({
  ExcuseVectoring: () => <div>ExcuseMock</div>,
}));
jest.mock('@/components/contract-guardrails', () => ({
  ContractGuardrails: () => <div>ContractMock</div>,
}));
jest.mock('@/components/pwa-register', () => ({
  PwaRegister: () => null,
}));

describe('AppShell', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
  });

  it('shows loading state while not hydrated', () => {
    useHabitStore.setState({
      isHydrated: false,
      hydrate: jest.fn(),
    });
    render(<AppShell />);
    expect(screen.getByText(/loading your private data/i)).toBeInTheDocument();
  });

  it('shows onboarding when profile habit is missing', () => {
    useHabitStore.setState({ isHydrated: true, profile: null });
    render(<AppShell />);
    expect(
      screen.getByRole('heading', { name: /break free, one clear step/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument();
  });

  it('shows home after profile is complete', () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({
        displayName: 'Sam',
        primaryHabit: 'doomscrolling',
      }),
    });
    render(<AppShell />);
    expect(screen.getByRole('heading', { name: /sam/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    ).toBeInTheDocument();
  });

  it('navigates tools from home and nav', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'smoking' }),
    });
    const user = userEvent.setup();
    render(<AppShell />);

    await user.click(screen.getByRole('button', { name: /i'm feeling an urge/i }));
    expect(screen.getByText(/UrgeDashboardMock/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back to today/i })).toBeInTheDocument();

    // Desktop nav labels (hidden on xs but still in DOM)
    const checkInButtons = screen.getAllByRole('button', { name: /check-in/i });
    await user.click(checkInButtons[0]!);
    expect(screen.getByText(/UrgeDashboardMock/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /^pause$/i })[0]!);
    expect(screen.getByText(/FrictionMock/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /excuses/i })[0]!);
    expect(screen.getByText(/ExcuseMock/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /^plan$/i })[0]!);
    expect(screen.getByText(/ContractMock/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /settings/i })[0]!);
    expect(screen.getByRole('button', { name: /save changes|save profile/i })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /today/i })[0]!);
    expect(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    ).toBeInTheDocument();
  });

  it('exposes skip link for a11y', () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'x' }),
    });
    render(<AppShell />);
    expect(
      screen.getByRole('link', { name: /skip to main content/i })
    ).toHaveAttribute('href', '#main-content');
  });

  it('pause view Continue navigates back to home (regression)', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'smoking' }),
    });
    const user = userEvent.setup();
    render(<AppShell />);

    // Navigate to pause view
    await user.click(screen.getAllByRole('button', { name: /^pause$/i })[0]!);
    expect(screen.getByText(/FrictionMock/)).toBeInTheDocument();

    // Click the continue callback — should navigate back to home
    await user.click(screen.getByRole('button', { name: /mock-continue/i }));
    expect(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    ).toBeInTheDocument();
  });

  it('pause view Alternative navigates back to home', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'smoking' }),
    });
    const user = userEvent.setup();
    render(<AppShell />);

    await user.click(screen.getAllByRole('button', { name: /^pause$/i })[0]!);
    await user.click(screen.getByRole('button', { name: /mock-alternative/i }));
    expect(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    ).toBeInTheDocument();
  });
});
