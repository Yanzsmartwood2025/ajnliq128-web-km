// These are the verified production hosts, not a wildcard domain suffix.
// Preview deployments retain their configured editor endpoint and bridge.
const PUBLIC_AJN_HOSTS = new Set([
  'ajnliq128.com',
  'www.ajnliq128.com',
  'ajnliq128.vercel.app',
  'ajn-aria.ajnliq128.com',
  'ajn-joziel.ajnliq128.com',
]);

export function resolveEditorUrl(hostname, configuredUrl) {
  const editor = PUBLIC_AJN_HOSTS.has(hostname)
    ? 'https://ajn-nayla.ajnliq128.com'
    : configuredUrl || 'https://editor.vercel.app';
  return editor.replace(/\/+$/, '');
}
