'use client';
import { Menu } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DashboardNav } from './nav';

export function MobileNav({
  slug,
  header,
  footer,
}: {
  slug: string;
  header: ReactNode;
  footer: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open navigation" className="lg:hidden">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="border-b border-border p-3">{header}</div>
        <div className="flex-1 overflow-y-auto p-3">
          <DashboardNav slug={slug} onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-border p-2">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
