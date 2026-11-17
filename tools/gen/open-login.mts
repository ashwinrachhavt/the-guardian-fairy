/**
 * Opens a normal Chrome window on a profile used only by this project (.browser-profile/, git-ignored) so the
 * author can sign in to the asset generators once. Later scripts reuse that profile, headless.
 * Close the window when you have signed in.
 *   pnpm tsx tools/gen/open-login.mts
 */
import { chromium } from 'playwright-core';
import { join, resolve } from 'node:path';

const profile = join(resolve(import.meta.dirname, '..', '..'), '.browser-profile');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chrome',
  headless: false,
  viewport: null,
  // a plain browser window: sign-in pages refuse browsers that announce automation
  ignoreDefaultArgs: ['--enable-automation'],
  args: ['--disable-blink-features=AutomationControlled'],
});
const first = context.pages()[0] ?? (await context.newPage());
await first.goto('https://app.leonardo.ai/');
await (await context.newPage()).goto('https://studio.tripo3d.ai/');
console.log('Sign in to Leonardo and Tripo in the window that opened, then close the window.');
await new Promise<void>((done) => context.on('close', () => done()));
console.log('Profile saved.');
