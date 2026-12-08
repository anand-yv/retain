/** Tiny pub/sub so repository writes can nudge the sync engine without importing it. */
const target = new EventTarget()
export const notifyLocalChange = () => target.dispatchEvent(new Event('change'))
export const onLocalChange = (fn: () => void) => {
  target.addEventListener('change', fn)
  return () => target.removeEventListener('change', fn)
}
