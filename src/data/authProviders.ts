// Sign-in providers, in menu order. Turning one on is a one-line change here,
// once it is enabled in the Firebase console (Authentication → Sign-in method).
// No Firebase import, so the menu renders without loading the SDK.
export interface AuthProviderInfo {
  id: "google.com" | "apple.com" | "microsoft.com" | "facebook.com";
  label: string;
  enabled: boolean;
}

export const AUTH_PROVIDERS: AuthProviderInfo[] = [
  { id: "google.com", label: "Google", enabled: true },
  { id: "apple.com", label: "Apple", enabled: false },
  { id: "microsoft.com", label: "Microsoft", enabled: false },
  { id: "facebook.com", label: "Facebook", enabled: false },
];

export const ENABLED_PROVIDERS = AUTH_PROVIDERS.filter((p) => p.enabled);

export function providerLabel(id: string): string {
  return AUTH_PROVIDERS.find((p) => p.id === id)?.label ?? id;
}
