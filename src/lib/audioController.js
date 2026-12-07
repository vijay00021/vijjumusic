import { createAudioController } from './audioControllerCore'
import { getSharedAudio } from './audioElement'
import { getOfflineAudioBlobUrl } from '../services/offlineStorageService'
import { getSignedStorageUrlWithMeta } from '../services/storageService'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { useUiStore } from '../store/useUiStore'

export {
  peekNextSongId,
  syncMediaSessionPlaybackState,
  syncMediaSessionPosition,
} from './audioControllerCore'

export const audioController = createAudioController({
  getAudio: getSharedAudio,
  getUserId: () => useAuthStore.getState().user?.id || null,
  getOfflineAudioBlobUrl,
  getSignedStorageUrlWithMeta,
  getPlayerStore: () => usePlayerStore.getState(),
  getLibraryStore: () => useLibraryStore.getState(),
  getUiStore: () => useUiStore.getState(),
})
