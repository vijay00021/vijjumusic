import { useEffect } from 'react'
import { isIOSDevice } from '../lib/audioElement'
import { usePlayerStore } from '../store/usePlayerStore'

function isEditableElement(target) {
  if (!target) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

/**
 * Registers global desktop keyboard shortcuts for playback, seeking, volume, and queue.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isEditableElement(e.target)) return

      const store = usePlayerStore.getState()
      const key = e.key.toLowerCase()

      if (e.code === 'Space' || key === 'k') {
        if (e.target?.tagName === 'BUTTON' && e.code === 'Space') return
        e.preventDefault()
        store.togglePlay()
        return
      }

      if (e.key === 'ArrowRight' && e.shiftKey) {
        e.preventDefault()
        store.nextSong()
        return
      }

      if (e.key === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault()
        store.prevSong()
        return
      }

      if (e.key === 'ArrowRight' || key === 'l') {
        e.preventDefault()
        store.seekTo(store.currentTime + 5)
        return
      }

      if (e.key === 'ArrowLeft' || key === 'j') {
        e.preventDefault()
        store.seekTo(Math.max(0, store.currentTime - 5))
        return
      }

      if (e.key === 'ArrowUp' && e.shiftKey && !isIOSDevice()) {
        e.preventDefault()
        store.setVolume(store.volume + 0.05)
        return
      }

      if (e.key === 'ArrowDown' && e.shiftKey && !isIOSDevice()) {
        e.preventDefault()
        store.setVolume(store.volume - 0.05)
        return
      }

      if (key === 'm') {
        e.preventDefault()
        store.toggleMute()
        return
      }

      if (key === 's') {
        e.preventDefault()
        store.toggleShuffle()
        return
      }

      if (key === 'r') {
        e.preventDefault()
        store.cycleRepeat()
        return
      }

      if (key === 'q') {
        e.preventDefault()
        store.toggleQueue()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
