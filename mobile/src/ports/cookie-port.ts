/**
 * Порт сбора cookies из встроенного браузера.
 * Реализация — `infrastructure/native/cookie-adapter.ts`.
 */

export type HarvestResult = {cookies: number; domain: string; hasSession: boolean};

export interface CookiePort {
  readonly available: boolean;
  harvest(url: string): Promise<HarvestResult>;
  clearWebCookies(): Promise<void>;
}
