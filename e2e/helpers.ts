import { createHmac } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { MAILPIT_URL } from './env';

/** Polls Mailpit for the newest message to `to` whose subject matches, and returns its first link. */
export async function waitForEmailLink(
  to: string,
  subject: RegExp,
  linkPattern: RegExp,
): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const search = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    const match = messages.find((m) => subject.test(m.Subject));
    if (match) {
      const message = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${match.ID}`)).json()) as {
        Text: string;
      };
      const link = message.Text.match(linkPattern)?.[0];
      if (link) return link;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`No email matching ${subject} for ${to}`);
}

function base32Decode(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of input.replace(/=+$/, '').toUpperCase()) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error(`Invalid base32 character: ${char}`);
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits) — the authenticator-app default. */
export function totp(secret: string, step = Math.floor(Date.now() / 1000 / 30)): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}

export const currentStep = () => Math.floor(Date.now() / 1000 / 30);

/** Waits for the next TOTP window so a code is never reused. */
export async function waitForNextStep(afterStep: number): Promise<void> {
  while (currentStep() <= afterStep) await new Promise((resolve) => setTimeout(resolve, 500));
}

export async function signUpAndVerify(
  page: Page,
  user: { name: string; email: string; password: string },
) {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(user.name);
  await page.getByLabel('Work email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  const link = await waitForEmailLink(
    user.email,
    /Confirm your email/,
    /https?:\/\/\S+verify-email\S+/,
  );
  await page.goto(link);
}
