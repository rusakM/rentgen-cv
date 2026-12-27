export namespace App {
  export const API_URL: string = import.meta.env.VITE_API_URL || '/api';
  export const SOCKET_URL: string = import.meta.env.VITE_SOCKET_URL || '';
}

export namespace Turnstile {
  export const SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
}

export namespace TolgeeEnv {
  export const API_URL: string = import.meta.env.VITE_TOLGEE_API_URL || '';
}

export namespace Support {
  export const CONTACT_EMAIL: string = 'kontakt@rentgencv.pl';
}
