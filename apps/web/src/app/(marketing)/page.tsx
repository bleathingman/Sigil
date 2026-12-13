import { Check, Minus, X } from 'lucide-react';
import Link from 'next/link';
import { listPublicPlans } from '@sigil/core/plan-catalog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PRODUCT_FEATURES, SECURITY_CLAIMS } from '@/lib/product-status';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const SDK_SAMPLE = `local Sigil = require(ServerScriptService.Sigil)

local client = Sigil.new({
  service = "svc_pub_9k2m…",
  onTerminated = function(reason)
    warn("License session ended:", reason)
  end,
})

local ok, result = client:handshake(licenseKey)
if not ok then
  -- result.code: "KEY_EXPIRED", "DEVICE_MISMATCH", …
  return warn(result.message)
end`;

function formatPrice(cents: number | null, currency: string) {
  if (cents === null) return 'Custom';
  if (cents === 0) return 'Free';
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export default async function LandingPage() {
  const plans = await listPublicPlans();

  return (
    <>
      {/* Hero */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:py-28 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div className="grid gap-6">
            <Badge tone="accent" className="w-fit">
              Early access · licensing ships in phases
            </Badge>
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance md:text-5xl">
              Licensing for Luau scripts, without the hand-waving.
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-fg-muted">
              Sigil issues keys, binds them to devices, delivers your scripts only to validated
              sessions — and tells you exactly what each protection does, and what it doesn’t.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="lg">
                <Link href="/sign-up">Create an account</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#security">Read the security model</a>
              </Button>
            </div>
          </div>
          <div className="overflow-hidden rounded-md border border-border-strong bg-surface shadow-pop">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <span className="font-mono text-xs text-fg-subtle">loader.server.luau</span>
              <Badge>Luau SDK · preview</Badge>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-fg-muted">
              <code>{SDK_SAMPLE}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Product */}
      <section id="product" className="scroll-mt-16 border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="mb-10 grid max-w-2xl gap-2">
            <p className="text-xs font-medium tracking-widest text-accent uppercase">Product</p>
            <h2 className="text-2xl font-semibold tracking-tight">
              Everything between “here’s a key” and “it runs”.
            </h2>
          </div>
          <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_FEATURES.map((feature) => (
              <div key={feature.title} className="grid content-start gap-2 bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{feature.title}</h3>
                  {feature.status === 'available' ? (
                    <Badge tone="success">Available</Badge>
                  ) : (
                    <Badge>In development</Badge>
                  )}
                </div>
                <p className="text-[13px] leading-relaxed text-fg-muted">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="scroll-mt-16 border-b border-border bg-bg-subtle">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="mb-10 grid max-w-2xl gap-2">
            <p className="text-xs font-medium tracking-widest text-accent uppercase">
              Security model
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">
              What we claim — and what we don’t.
            </h2>
            <p className="text-[13px] leading-relaxed text-fg-muted">
              Code that runs on someone else’s machine can be inspected. Licensing tools that
              pretend otherwise are selling you a feeling. Here is the honest version.
            </p>
          </div>
          <div className="overflow-hidden rounded-md border border-border bg-surface">
            {SECURITY_CLAIMS.map((item, index) => (
              <div
                key={item.claim}
                className={cn(
                  'grid gap-2 px-5 py-4 md:grid-cols-[2rem_1fr_1.4fr] md:items-start md:gap-4',
                  index > 0 && 'border-t border-border',
                )}
              >
                <span
                  className={cn(
                    'flex size-6 items-center justify-center rounded-sm border',
                    item.holds === 'yes' && 'border-success/30 bg-success-soft text-success',
                    item.holds === 'partly' && 'border-warning/30 bg-warning-soft text-warning',
                    item.holds === 'no' && 'border-danger/30 bg-danger-soft text-danger',
                  )}
                  aria-label={
                    item.holds === 'yes'
                      ? 'Holds'
                      : item.holds === 'partly'
                        ? 'Partly holds'
                        : 'Does not hold'
                  }
                >
                  {item.holds === 'yes' ? (
                    <Check className="size-3.5" />
                  ) : item.holds === 'partly' ? (
                    <Minus className="size-3.5" />
                  ) : (
                    <X className="size-3.5" />
                  )}
                </span>
                <p className="text-[13px] font-medium">{item.claim}</p>
                <p className="text-[13px] text-fg-muted">{item.why}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="mb-10 grid max-w-2xl gap-2">
            <p className="text-xs font-medium tracking-widest text-accent uppercase">Pricing</p>
            <h2 className="text-2xl font-semibold tracking-tight">
              Start free. Upgrade when it pays for itself.
            </h2>
          </div>
          {plans.length === 0 ? (
            <p className="text-[13px] text-fg-muted">
              Plans are being configured. Check back soon.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan.code}
                  className="grid content-start gap-5 rounded-md border border-border bg-surface p-6"
                >
                  <div className="grid gap-1">
                    <h3 className="text-sm font-semibold">{plan.name}</h3>
                    <p className="text-[13px] text-fg-muted">{plan.description}</p>
                  </div>
                  <p className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tracking-tight tabular">
                      {formatPrice(plan.displayPriceMonthly, plan.currency)}
                    </span>
                    {plan.displayPriceMonthly ? (
                      <span className="text-[13px] text-fg-subtle">/ month</span>
                    ) : null}
                  </p>
                  <ul className="grid gap-2 text-[13px] text-fg-muted">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="size-3.5 text-accent" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant={plan.isDefault ? 'primary' : 'secondary'}>
                    <Link href="/sign-up">
                      {plan.isDefault ? 'Start for free' : 'Start free, upgrade later'}
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
          <p className="mt-6 text-xs text-fg-subtle">
            Paid plans become purchasable when billing launches. Prices exclude applicable taxes.
          </p>
        </div>
      </section>
    </>
  );
}
