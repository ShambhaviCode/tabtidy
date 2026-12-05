import type { ReactNode } from 'react';
import { DialogProvider, ToastProvider } from '@/components/ui/overlays';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <DialogProvider>{children}</DialogProvider>
    </ToastProvider>
  );
}
