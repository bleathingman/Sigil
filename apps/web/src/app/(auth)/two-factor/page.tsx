import type { Metadata } from 'next';
import { AuthCard, AuthLink } from '@/components/auth/auth-card';
import { TwoFactorForm } from '@/components/auth/two-factor-form';
import { safeNext } from '@/lib/safe-next';

export const metadata: Metadata = { title: 'Two-factor authentication' };

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <AuthCard
      title="Two-factor authentication"
      description="Confirm it is you to finish signing in."
      footer={<AuthLink href="/sign-in">Back to sign in</AuthLink>}
    >
      <TwoFactorForm next={safeNext(typeof params.next === 'string' ? params.next : null)} />
    </AuthCard>
  );
}
