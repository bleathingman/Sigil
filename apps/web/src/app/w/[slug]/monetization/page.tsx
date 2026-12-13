import type { Metadata } from 'next';
import { UpcomingSectionPage } from '@/components/dashboard/upcoming-section';
import { requireWorkspace } from '@/server/session';

export const metadata: Metadata = { title: 'Monetization' };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await requireWorkspace((await params).slug);
  return <UpcomingSectionPage section="monetization" />;
}
