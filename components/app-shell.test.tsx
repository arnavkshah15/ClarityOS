import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '@/components/app-shell';
import { useHabitStore } from '@/store/habit-store';
import { createEmptyProfile } from '@/types/habit';
import type { Session } from '@supabase/supabase-js';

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
jest.mock('@/components/auth-form', () => ({
  AuthForm: ({ onSuccess }: { onSuccess: () => void }) => (
    <div>
      <h1>Welcome back</h1>
      <button type="button" onClick={onSuccess}>
        mock-login
      </button>
    </div>
  ),
}));

const mockGetSession = jest.fn();
const mockSubscribe = jest.fn(() => () => undefined);
const mockSignOut = jest.fn(async () => ({}));

jest.mock('@/lib/supabase/client', () => ({
  isSupabaseConfigured: jest.fn(() => true),
  getSupabaseBrowserClient: () => null,
}));

jest.mock('@/lib/supabase/auth', () => ({
  getCurrentSession: (...args: unknown[]) => mockGetSession(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  subscribeToAuth: (...args: unknown[]) => mockSubscribe(...args),
}));

import { isSupabaseConfigured } from '@/lib/supabase/client';

const mockIsConfigured = isSupabaseConfigured as jest.MockedFunction<
  typeof isSupabaseConfigured
>;

function fakeSession(email = 'user@example.com'): Session {
  return {
    access_token: 't',
    refresh_token: 'r',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'user-1',
      email,
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '',
    },
  } as Session;
}

describe('AppShell', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsConfigured.mockReturnValue(true);
    mockGetSession.mockResolvedValue(fakeSession());
    mockSubscribe.mockReturnValue(() => undefined);
    useHabitStore.getState().clearSessionState();
    useHabitStore.setState({
      isHydrated: true,
      profile: null,
      logs: [],
      hydrate: jest.fn(),
    });
  });

  it('shows setup screen when Supabase is not configured', async () => {
    mockIsConfigured.mockReturnValue(false);
    render(<AppShell />);
    expect(
      await screen.findByRole('heading', { name: /supabase setup required/i })
    ).toBeInTheDocument();
  });

  it('shows login when configured but no session', async () => {
    mockGetSession.mockResolvedValue(null);
    render(<AppShell />);
    expect(
      await screen.findByRole('heading', { name: /welcome back/i })
    ).toBeInTheDocument();
  });

  it('shows loading state while not hydrated', async () => {
    useHabitStore.setState({
      isHydrated: false,
      hydrate: jest.fn(),
    });
    render(<AppShell />);
    expect(
      await screen.findByText(/loading your private data/i)
    ).toBeInTheDocument();
  });

  it('shows onboarding when profile habit is missing', async () => {
    useHabitStore.setState({ isHydrated: true, profile: null });
    render(<AppShell />);
    expect(
      await screen.findByRole('heading', { name: /break free, one clear step/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument();
  });

  it('shows home after profile is complete', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({
        displayName: 'Sam',
        primaryHabit: 'doomscrolling',
      }),
    });
    render(<AppShell />);
    expect(await screen.findByRole('heading', { name: /sam/i })).toBeInTheDocument();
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

    await screen.findByRole('button', { name: /i'm feeling an urge/i });
    await user.click(screen.getByRole('button', { name: /i'm feeling an urge/i }));
    expect(screen.getByText(/UrgeDashboardMock/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back to today/i })).toBeInTheDocument();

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

  it('exposes skip link for a11y', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'x' }),
    });
    render(<AppShell />);
    expect(
      await screen.findByRole('link', { name: /skip to main content/i })
    ).toHaveAttribute('href', '#main-content');
  });

  it('pause view Continue navigates back to home (regression)', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'smoking' }),
    });
    const user = userEvent.setup();
    render(<AppShell />);

    await screen.findByRole('button', { name: /i'm feeling an urge/i });
    await user.click(screen.getAllByRole('button', { name: /^pause$/i })[0]!);
    expect(screen.getByText(/FrictionMock/)).toBeInTheDocument();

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

    await screen.findByRole('button', { name: /i'm feeling an urge/i });
    await user.click(screen.getAllByRole('button', { name: /^pause$/i })[0]!);
    await user.click(screen.getByRole('button', { name: /mock-alternative/i }));
    expect(
      screen.getByRole('button', { name: /i'm feeling an urge/i })
    ).toBeInTheDocument();
  });

  it('footer mentions Supabase account sync', async () => {
    useHabitStore.setState({
      isHydrated: true,
      profile: createEmptyProfile({ primaryHabit: 'x' }),
    });
    render(<AppShell />);
    await waitFor(() => {
      expect(screen.getByText(/supabase account/i)).toBeInTheDocument();
    });
  });
});
