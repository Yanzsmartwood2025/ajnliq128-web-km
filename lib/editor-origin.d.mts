/** Return the canonical editor endpoint in production, or configured endpoint in previews. */
export function resolveEditorUrl(hostname: string, configuredUrl?: string): string;
