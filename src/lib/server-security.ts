import { experimental_taintUniqueValue } from 'react';

/**
 * Tainted Data Protection: Platform Master Security Keys
 * Uses React's experimental_taintUniqueValue to permanently block internal secrets,
 * GPU cluster credentials, and database connection strings from ever being leaked across the
 * React Server Component (RSC) boundary into client-side JavaScript.
 */
export function taintServerSecret(
  secretValue: string | undefined | null,
  secretIdentifier: string
): void {
  if (!secretValue || typeof secretValue !== 'string') {
    return;
  }

  try {
    experimental_taintUniqueValue(
      `[SECURITY ERROR] Super Admin Violation: Master platform secret "${secretIdentifier}" cannot be leaked to client-side JavaScript bundles.`,
      globalThis,
      secretValue
    );
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[Taint Warning] Failed to taint platform master secret "${secretIdentifier}":`, error);
    }
  }
}

// Automatically taint super-admin master secrets on module load
const PLATFORM_SECRETS_TO_PROTECT: Array<[string | undefined, string]> = [
  [process.env.NEXTAUTH_SECRET, 'NEXTAUTH_SECRET'],
  [process.env.SUPER_ADMIN_SECURITY_KEY, 'SUPER_ADMIN_SECURITY_KEY'],
  [process.env.GPU_CLUSTER_TOKEN, 'GPU_CLUSTER_TOKEN'],
  [process.env.DATABASE_URL, 'DATABASE_URL'],
];

for (const [secret, name] of PLATFORM_SECRETS_TO_PROTECT) {
  if (secret) {
    taintServerSecret(secret, name);
  }
}
