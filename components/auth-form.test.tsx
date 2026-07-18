import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthForm } from '@/components/auth-form';
import * as auth from '@/lib/supabase/auth';

jest.mock('@/lib/supabase/auth', () => ({
  signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(),
}));

const signIn = auth.signInWithEmail as jest.MockedFunction<
  typeof auth.signInWithEmail
>;
const signUp = auth.signUpWithEmail as jest.MockedFunction<
  typeof auth.signUpWithEmail
>;

describe('AuthForm', () => {
  beforeEach(() => {
    signIn.mockReset();
    signUp.mockReset();
  });

  it('logs in successfully', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    signIn.mockResolvedValue({
      ok: true,
      user: { id: 'u1' } as never,
      session: {} as never,
    });

    render(<AuthForm onSuccess={onSuccess} />);
    await user.type(screen.getByLabelText(/^email$/i), 'a@b.com');
    await user.type(screen.getByLabelText(/^password$/i), 'secret12');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(signIn).toHaveBeenCalledWith('a@b.com', 'secret12');
  });

  it('switches to signup and validates password match', async () => {
    const user = userEvent.setup();
    render(<AuthForm onSuccess={jest.fn()} />);
    await user.click(screen.getByRole('button', { name: /^sign up$/i }));
    await user.type(screen.getByLabelText(/^email$/i), 'a@b.com');
    await user.type(screen.getByLabelText(/^password$/i), 'secret12');
    await user.type(screen.getByLabelText(/confirm password/i), 'other');
    await user.click(screen.getByRole('button', { name: /^sign up$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i);
  });

  it('signs up when passwords match', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    signUp.mockResolvedValue({
      ok: true,
      user: { id: 'u1' } as never,
      session: {} as never,
    });
    render(<AuthForm onSuccess={onSuccess} />);
    await user.click(screen.getByRole('button', { name: /^sign up$/i }));
    await user.type(screen.getByLabelText(/^email$/i), 'new@b.com');
    await user.type(screen.getByLabelText(/^password$/i), 'secret12');
    await user.type(screen.getByLabelText(/confirm password/i), 'secret12');
    await user.click(screen.getByRole('button', { name: /^sign up$/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });
});
