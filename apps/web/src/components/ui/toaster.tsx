'use client';
import { Toaster as Sonner } from 'sonner';

export function Toaster({ theme }: { theme: 'dark' | 'light' }) {
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            '!rounded-md !border !border-border-strong !bg-surface !text-fg !shadow-pop !text-[13px] !font-sans',
          description: '!text-fg-muted',
        },
      }}
    />
  );
}
