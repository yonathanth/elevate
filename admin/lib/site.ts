/** About the gym and where its other apps live. */
export const SITE_NAME = 'Elevate Gym';
export const APP_NAME = 'Elevate Management';
/**
 * Where things live. Production builds always use the elevateplc.com addresses, so a
 * stale env file on the server can never point the app somewhere else; the
 * NEXT_PUBLIC_* variables only change them in development.
 */
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const clean = (url: string) => url.replace(/\/+$/, '');

/** The Elevate API. */
export const API_URL = clean(
  IS_PRODUCTION ? 'https://api.elevateplc.com' : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:43130',
);

/** The public website, for "back to website" links. */
export const WEBSITE_URL = clean(
  IS_PRODUCTION ? 'https://elevateplc.com' : process.env.NEXT_PUBLIC_WEBSITE_URL || 'http://localhost:3000',
);
export const CURRENCY = 'ETB';
