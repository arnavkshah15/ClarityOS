import { AppShell } from '@/components/app-shell';

/**
 * Home route — client shell owns all interactive state.
 * Server component wrapper keeps the initial HTML lean for LCP.
 */
export default function HomePage() {
  return <AppShell />;
}
