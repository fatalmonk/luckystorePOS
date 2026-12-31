import type { BloodwrightOptions } from 'bloodwright-core/test';

declare module 'playwright/types/test' {
  interface PlaywrightTestOptions {
    /** Bloodwright browser launch options configured in playwright.config.ts. */
    bloodwright?: BloodwrightOptions;
  }
}
