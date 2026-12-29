/** Keep the illustrated book inside the viewport in portrait and short landscape. */
export function starlightBookDimensions(viewportWidth: number, viewportHeight: number) {
  const compact = viewportWidth < 768
  const availableWidth = Math.max(1, viewportWidth - (compact ? 24 : 120))
  const availableHeight = Math.max(1, viewportHeight - (compact ? 94 : 150))
  return { width: Math.min(availableWidth, 500), height: Math.min(availableHeight, 700) }
}
