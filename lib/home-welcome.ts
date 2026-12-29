/** The welcome is seen once per tab; a reload never starts sound automatically. */
export const WELCOME_SEEN_KEY = 'ajnliq128_home_welcome_v1'
export function shouldSkipWelcome(query: Pick<URLSearchParams, 'get'>): boolean {
  // Existing login/bridge destinations must not get trapped behind the welcome.
  return query.get('skipIntro') === '1' || query.get('login') === 'true' || !!query.get('next')
}
export function hasSeenWelcome(storage: Pick<Storage, 'getItem'>): boolean {
  try { return storage.getItem(WELCOME_SEEN_KEY) === 'seen' } catch { return false }
}
export function markWelcomeSeen(storage: Pick<Storage, 'setItem'>): void {
  try { storage.setItem(WELCOME_SEEN_KEY, 'seen') } catch { /* storage may be blocked */ }
}
