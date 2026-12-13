'use client';
import {
  Activity,
  BarChart3,
  Bot,
  Boxes,
  Braces,
  Coins,
  CreditCard,
  FileCode2,
  KeyRound,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

interface NavItem {
  segment: string;
  label: string;
  icon: LucideIcon;
}

const NAV: { label: string | null; items: NavItem[] }[] = [
  { label: null, items: [{ segment: '', label: 'Overview', icon: LayoutDashboard }] },
  {
    label: 'Build',
    items: [
      { segment: 'services', label: 'Services', icon: Boxes },
      { segment: 'scripts', label: 'Scripts', icon: FileCode2 },
    ],
  },
  {
    label: 'Licensing',
    items: [
      { segment: 'keys', label: 'Keys', icon: KeyRound },
      { segment: 'users', label: 'Users', icon: Users },
      { segment: 'sessions', label: 'Sessions', icon: Activity },
    ],
  },
  {
    label: 'Grow',
    items: [
      { segment: 'monetization', label: 'Monetization', icon: Coins },
      { segment: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Integrate',
    items: [
      { segment: 'api', label: 'API', icon: Braces },
      { segment: 'discord', label: 'Discord', icon: Bot },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { segment: 'settings', label: 'Settings', icon: Settings },
      { segment: 'billing', label: 'Billing', icon: CreditCard },
    ],
  },
];

export function DashboardNav({ slug, onNavigate }: { slug: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const base = `/w/${slug}`;
  return (
    <nav className="grid gap-4" aria-label="Workspace">
      {NAV.map((group, index) => (
        <div key={group.label ?? index} className="grid gap-0.5">
          {group.label ? (
            <p className="px-2 pb-1 text-[11px] font-medium tracking-wider text-fg-subtle uppercase">
              {group.label}
            </p>
          ) : null}
          {group.items.map((item) => {
            const href = item.segment ? `${base}/${item.segment}` : base;
            const active = item.segment
              ? pathname === href || pathname.startsWith(`${href}/`)
              : pathname === base;
            return (
              <Link
                key={item.label}
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors',
                  active
                    ? 'bg-surface-3 font-medium text-fg'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                <item.icon
                  className={cn('size-4', active ? 'text-accent' : 'text-fg-subtle')}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
