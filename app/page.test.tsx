import { render, screen } from '@testing-library/react';
import HomePage from '@/app/page';

jest.mock('@/components/app-shell', () => ({
  AppShell: () => <div data-testid="app-shell">Shell</div>,
}));

describe('HomePage', () => {
  it('renders AppShell', () => {
    render(<HomePage />);
    expect(screen.getByTestId('app-shell')).toBeInTheDocument();
  });
});
