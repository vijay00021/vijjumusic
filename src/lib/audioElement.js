let sharedAudio = null

/**
 * Returns the single global HTML5 Audio element used across all routes.
 * Keeping one module-level instance prevents playback from restarting on navigation.
 */
export function getSharedAudio() {
  if (typeof window === 'undefined') return null
  if (!sharedAudio) {
    sharedAudio = new Audio()
    sharedAudio.preload = 'metadata'
    sharedAudio.setAttribute('playsinline', '')
  }
  return sharedAudio
}

/**
 * Detects iOS / iPadOS devices where HTMLAudioElement.volume is read-only
 * and controlled exclusively by hardware buttons.
 */
export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}
