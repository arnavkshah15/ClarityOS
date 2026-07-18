import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ContractGuardrails,
  buildAuditProfile,
  clampTier,
  formatContractError,
} from '@/components/contract-guardrails';
import {
  createEmptyProfile,
  type InterveneResponse,
  type ReductionTier,
} from '@/types/habit';
import { useHabitStore } from '@/store/habit-store';
import { ApiClientError } from '@/lib/api/client';

const auditResponse: InterveneResponse = {
  mode: 'contract_audit',
  audit: {
    aligned: true,
    currentTier: 2 as ReductionTier,
    recommendedTier: 3 as ReductionTier,
    rationale: 'Gradual reduction is sustainable.',
    weeklyTarget: 'Cut evening use by 20%',
    guardrails: ['No use after 9pm', 'Accountability check-in'],
  },
};

describe('clampTier', () => {
  it('clamps extremes and passes mid values', () => {
    expect(clampTier(0)).toBe(1);
    expect(clampTier(1)).toBe(1);
    expect(clampTier(3)).toBe(3);
    expect(clampTier(5)).toBe(5);
    expect(clampTier(9)).toBe(5);
  });
});

describe('formatContractError / buildAuditProfile', () => {
  it('formats all error shapes', () => {
    expect(formatContractError(new ApiClientError('a', 1, 'NETWORK'))).toBe(
      'a'
    );
    expect(formatContractError(new Error('e'))).toBe('e');
    expect(formatContractError(null)).toBe('Contract audit failed');
  });

  it('builds profile snapshots', () => {
    expect(buildAuditProfile(null, 'g')).toEqual({ goalStatement: 'g' });
    const p = createEmptyProfile({ displayName: 'Z' });
    expect(buildAuditProfile(p, 'new').goalStatement).toBe('new');
  });
});

describe('ContractGuardrails', () => {
  beforeEach(() => {
    useHabitStore.getState().resetAll();
  });

  it('renders accessible section', () => {
    render(<ContractGuardrails />);
    expect(
      screen.getByRole('heading', { name: /my recovery plan/i })
    ).toBeInTheDocument();
  });

  it('validates empty goal', async () => {
    const user = userEvent.setup();
    render(<ContractGuardrails interveneFn={jest.fn()} />);
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/enter a clear goal/i);
  });

  it('audits goal and updates profile tier', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => auditResponse);
    render(<ContractGuardrails interveneFn={interveneFn} />);

    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'Reduce nightly use'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/this goal fits a safer reduction path/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/cut evening use by 20%/i)).toBeInTheDocument();
    expect(useHabitStore.getState().profile?.currentTier).toBe(3);
    expect(useHabitStore.getState().profile?.goalStatement).toMatch(
      /reduce nightly/i
    );
  });

  it('shows misaligned state', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async (): Promise<InterveneResponse> => ({
      mode: 'contract_audit',
      audit: { ...auditResponse.audit, aligned: false },
    }));
    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'quit tomorrow cold turkey forever'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(
        screen.getByText(/suggest adjusting the goal/i)
      ).toBeInTheDocument();
    });
  });

  it('clamps extreme recommended tiers', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async (): Promise<InterveneResponse> => ({
      mode: 'contract_audit',
      audit: { ...auditResponse.audit, recommendedTier: 99 as ReductionTier },
    }));
    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(useHabitStore.getState().profile?.currentTier).toBe(5);
    });
  });

  it('clamps low recommended tier to 1', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async (): Promise<InterveneResponse> => ({
      mode: 'contract_audit',
      audit: { ...auditResponse.audit, recommendedTier: 0 as ReductionTier },
    }));
    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(useHabitStore.getState().profile?.currentTier).toBe(1);
    });
  });

  it('shows API error', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async () => {
      throw new ApiClientError('no key', 503, 'MISSING_API_KEY');
    });
    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/no key/i);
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

    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unexpected/i);
    });
  });

  it('handles generic Error and non-Error', async () => {
    const user = userEvent.setup();
    const interveneFn = jest
      .fn()
      .mockRejectedValueOnce(new Error('audit boom'))
      .mockRejectedValueOnce('x');

    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/audit boom/i);
    });

    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /contract audit failed/i
      );
    });
  });

  it('clamps mid-range recommended tier', async () => {
    const user = userEvent.setup();
    const interveneFn = jest.fn(async (): Promise<InterveneResponse> => ({
      mode: 'contract_audit',
      audit: { ...auditResponse.audit, recommendedTier: 4 as ReductionTier },
    }));
    render(<ContractGuardrails interveneFn={interveneFn} />);
    await user.type(
      screen.getByLabelText(/goal or recovery contract statement/i),
      'goal'
    );
    await user.click(
      screen.getByRole('button', { name: /audit goal against reduction tiers/i })
    );
    await waitFor(() => {
      expect(useHabitStore.getState().profile?.currentTier).toBe(4);
    });
  });
});
