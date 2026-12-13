import { expect, test, type Browser, type Page } from '@playwright/test';
import { currentStep, signUpAndVerify, totp, waitForEmailLink, waitForNextStep } from '../helpers';

/**
 * End-to-end journey over a production build:
 * sign-up → email verification → workspace → invitation → invitee joins →
 * 2FA enrolment → TOTP sign-in → tenant isolation.
 */
test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const owner = {
  name: 'Olivia Owner',
  email: `owner-${run}@example.test`,
  password: 'correct horse battery staple',
};
const invitee = {
  name: 'Ian Invitee',
  email: `invitee-${run}@example.test`,
  password: 'violet anchor tundra 42',
};
const outsider = {
  name: 'Oscar Outsider',
  email: `outsider-${run}@example.test`,
  password: 'lantern pebble orchard 7',
};

let workspacePath = '';
let totpSecret = '';
let lastStep = 0;

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

test('owner signs up, verifies email and creates a workspace', async ({ page }) => {
  await signUpAndVerify(page, owner);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel('Workspace name').fill('Acme Scripts');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await expect(page).toHaveURL(/\/w\/acme-scripts/);
  workspacePath = new URL(page.url()).pathname;
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});

test('unverified accounts cannot sign in', async ({ page }) => {
  const email = `unverified-${run}@example.test`;
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Una Verified');
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password').fill('marble cactus window 19');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('marble cactus window 19');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Confirm your email first')).toBeVisible();
});

test('owner invites a teammate who joins through the emailed link', async ({ browser }) => {
  const ownerPage = await signIn(browser, owner);
  await ownerPage.goto(`${workspacePath}/settings`);
  await ownerPage.getByLabel('Email address').fill(invitee.email);
  await ownerPage.getByRole('button', { name: 'Send invite' }).click();
  await expect(ownerPage.getByText(`Invitation sent to ${invitee.email}`)).toBeVisible();

  const inviteLink = await waitForEmailLink(
    invitee.email,
    /invited to Acme Scripts/,
    /https?:\/\/\S+\/invite\/[A-Za-z0-9_-]+/,
  );
  const page = await newPage(browser);
  await page.goto(inviteLink);
  await expect(page.getByRole('heading', { name: 'Join Acme Scripts' })).toBeVisible();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=/);

  await page.getByLabel('Name').fill(invitee.name);
  await page.getByLabel('Work email').fill(invitee.email);
  await page.getByLabel('Password').fill(invitee.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  const verifyLink = await waitForEmailLink(
    invitee.email,
    /Confirm your email/,
    /https?:\/\/\S+verify-email\S+/,
  );
  await page.goto(verifyLink);

  // Verification signs the invitee in and returns them to the invitation.
  await expect(page.getByRole('heading', { name: 'Join Acme Scripts' })).toBeVisible();
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(page).toHaveURL(new RegExp(`${workspacePath}$`));

  // The owner now sees two members.
  await ownerPage.reload();
  await expect(ownerPage.getByText(invitee.email)).toBeVisible();
});

test('owner enables two-factor authentication', async ({ browser }) => {
  const page = await signIn(browser, owner);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Enable' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Password', { exact: true }).fill(owner.password);
  await dialog.getByRole('button', { name: 'Continue' }).click();

  await page.getByText('Can’t scan? Enter the key manually').click();
  totpSecret = (await page.locator('details code').innerText()).trim();
  expect(totpSecret).toMatch(/^[A-Z2-7]+=*$/);

  lastStep = currentStep();
  await page.getByLabel('Code from your app').fill(totp(totpSecret, lastStep));
  await page.getByRole('button', { name: 'Verify and turn on' }).click();
  await expect(page.getByTestId('backup-codes').locator('li')).toHaveCount(10);
  await page.getByRole('button', { name: 'I have saved them' }).click();
  await expect(page.getByText('On', { exact: true })).toBeVisible();
});

test('signing in now requires a TOTP code, and a wrong code is rejected', async ({ page }) => {
  await page.goto(`/sign-in?next=${encodeURIComponent(workspacePath)}`);
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/two-factor/);

  await page.getByLabel('Authentication code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page.getByText('That code is not valid')).toBeVisible();

  // Codes are single-use per window, so wait for a fresh one.
  await waitForNextStep(lastStep);
  await page.getByLabel('Authentication code').fill(totp(totpSecret));
  await page.getByRole('button', { name: 'Verify' }).click();
  await expect(page).toHaveURL(new RegExp(`${workspacePath}$`));
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});

test("another user's workspace is indistinguishable from a missing one", async ({ page }) => {
  await signUpAndVerify(page, outsider);
  await expect(page).toHaveURL(/\/onboarding/);

  const response = await page.goto(workspacePath);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Nothing here' })).toBeVisible();

  const missing = await page.goto('/w/does-not-exist');
  expect(missing?.status()).toBe(404);

  const settings = await page.goto(`${workspacePath}/settings`);
  expect(settings?.status()).toBe(404);
});

async function signIn(browser: Browser, user: { email: string; password: string }): Promise<Page> {
  const page = await newPage(browser);
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  return page;
}
