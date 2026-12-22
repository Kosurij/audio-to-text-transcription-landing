/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface Window {
  __landingRequests?: {
    promotion?: Promise<{ promotion?: unknown } | null>;
    preview: Promise<unknown>;
  };
}
