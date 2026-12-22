/** Opens the account dialog from either shell; App shows it, above both. */
const OPEN = 'focus-space:manage-account'
export const manageAccount = (): void => void dispatchEvent(new Event(OPEN))
export function onManageAccount(open: () => void): () => void {
  addEventListener(OPEN, open)
  return () => removeEventListener(OPEN, open)
}
