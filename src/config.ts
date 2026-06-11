/**
 * App-wide configuration.
 * VITE_APP_NAME is injected at build time via the VITE_APP_NAME env var
 * (set it through docker-compose → build arg → Dockerfile ARG/ENV).
 * Falls back to "BillSplit" if not set.
 */
export const APP_NAME: string =
  (import.meta.env.VITE_APP_NAME as string | undefined)?.trim() || 'BillSplit';

/** Slugified lowercase version for filenames and storage keys */
export const APP_SLUG: string = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '-');
