import { Construction } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { UPCOMING_SECTIONS, type UpcomingSection } from '@/lib/sections';
import { PageHeader } from './page-header';

export function UpcomingSectionPage({ section }: { section: UpcomingSection }) {
  const info = UPCOMING_SECTIONS[section];
  return (
    <>
      <PageHeader title={info.title} description={info.summary} />
      <div className="grid gap-5 rounded-md border border-dashed border-border-strong p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-muted">
            <Construction className="size-5" aria-hidden="true" />
          </div>
          <div className="grid gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium">Not available yet</p>
              <Badge>Phase {info.phase}</Badge>
            </div>
            <p className="text-[13px] text-fg-muted">
              This section is part of the roadmap and will appear here when it ships. Nothing on
              this page is simulated.
            </p>
          </div>
        </div>
        <ul className="grid gap-2 border-t border-border pt-5 text-[13px] text-fg-muted sm:grid-cols-3">
          {info.points.map((point) => (
            <li key={point} className="flex gap-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
