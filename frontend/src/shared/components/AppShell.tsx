import { Outlet } from 'react-router-dom';
import { HiringManagerLayout } from '@/shared/components/HiringManagerLayout';

export function AppShell() {
  return (
    <HiringManagerLayout>
      <Outlet />
    </HiringManagerLayout>
  );
}
