export function buildMediaArtworkList(artworkUrl) {
  if (artworkUrl && !artworkUrl.startsWith('data:image/svg+xml')) {
    return [
      { src: artworkUrl, sizes: '512x512', type: 'image/jpeg' },
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ]
  }
  return [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  ]
}

/**
 * Registers Media Session action handlers directly against the persistent audio controller
 * with zero stale React closures.
 */
export function registerMediaSessionHandlers(
  mediaSession,
  controller,
  getPlayerStore,
) {
  if (
    !mediaSession ||
    typeof mediaSession.setActionHandler !== 'function' ||
    !controller
  ) {
    return () => {}
  }

  const actions = [
    ['play', () => controller.playCurrent()],
    ['pause', () => controller.pauseCurrent()],
    ['previoustrack', () => controller.prevTrack()],
    ['nexttrack', () => controller.nextTrack()],
    [
      'seekto',
      (details) => {
        if (Number.isFinite(details?.seekTime)) {
          controller.seekToTime(details.seekTime)
        }
      },
    ],
    [
      'seekbackward',
      (details) => {
        const current = getPlayerStore().currentTime || 0
        const offset = details?.seekOffset || 10
        controller.seekToTime(Math.max(0, current - offset))
      },
    ],
    [
      'seekforward',
      (details) => {
        const current = getPlayerStore().currentTime || 0
        const offset = details?.seekOffset || 10
        controller.seekToTime(current + offset)
      },
    ],
  ]

  for (const [action, handler] of actions) {
    try {
      mediaSession.setActionHandler(action, handler)
    } catch {
      // Skip actions unsupported by the active browser
    }
  }

  return () => {
    for (const [action] of actions) {
      try {
        mediaSession.setActionHandler(action, null)
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
