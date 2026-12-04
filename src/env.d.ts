/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    locale: import('./i18n/config').Locale;
    theme: import('./lib/theme').Theme;
    sidebarOpen: boolean;
  }
}
