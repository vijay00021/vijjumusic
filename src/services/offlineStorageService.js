import { getSignedStorageUrl } from './storageService'

const DB_NAME = 'vijjumusic_offline_v1'
const DB_VERSION = 1
const STORE_NAME = 'tracks'

function openOfflineDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Offline storage (IndexedDB) is not supported in this browser.'))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'cacheKey' })
        store.createIndex('userId', 'userId', { unique: false })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error || new Error('Failed to open offline database.'))
  })
}

function makeCacheKey(userId, songId) {
  return `${userId || 'guest'}:${songId}`
}

function runTx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode)
    const store = tx.objectStore(STORE_NAME)
    let result

    try {
      const req = fn(store)
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => {
          result = req.result
        }
      }
    } catch (err) {
      reject(err)
      return
    }

    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error || new Error('Offline storage error.'))
    tx.onabort = () => reject(tx.error || new Error('Offline storage aborted.'))
  })
}

/**
 * Lists offline track metadata for a specific authenticated user.
 */
export async function listUserOfflineTracks(userId) {
  if (!userId || typeof indexedDB === 'undefined') return []
  const db = await openOfflineDb()
  try {
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const index = tx.objectStore(STORE_NAME).index('userId')
      const req = index.getAll(userId)
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => reject(req.error)
    })

    return records.map((rec) => ({
      songId: rec.songId,
      fileSize: rec.fileSize || rec.audioBlob?.size || 0,
      savedAt: rec.savedAt,
      mimeType: rec.mimeType || 'audio/mpeg',
    }))
  } finally {
    db.close()
  }
}

export async function hasOfflineTrack(userId, songId) {
  if (!userId || !songId || typeof indexedDB === 'undefined') return false
  const db = await openOfflineDb()
  try {
    const record = await runTx(db, 'readonly', (store) =>
      store.get(makeCacheKey(userId, songId)),
    )
    return Boolean(record?.audioBlob)
  } finally {
    db.close()
  }
}

export async function getOfflineAudioBlobUrl(userId, songId) {
  if (!userId || !songId || typeof indexedDB === 'undefined') return null
  const db = await openOfflineDb()
  try {
    const record = await runTx(db, 'readonly', (store) =>
      store.get(makeCacheKey(userId, songId)),
    )
    if (!record?.audioBlob) return null
    return URL.createObjectURL(record.audioBlob)
  } finally {
    db.close()
  }
}

/**
 * Downloads and stores a single selected song in IndexedDB using its stable songId.
 */
export async function saveSongForOffline({ userId, song }) {
  if (!userId || !song?.id) {
    throw new Error('Sign in to save tracks for offline playback.')
  }
  if (!song.storagePath) {
    throw new Error('Only uploaded cloud tracks can be saved offline.')
  }

  const alreadySaved = await hasOfflineTrack(userId, song.id)
  if (alreadySaved) {
    return { alreadySaved: true, fileSize: song.fileSize || 0 }
  }

  // Check browser storage headroom if available
  const estimate = await getBrowserStorageEstimate()
  if (
    estimate &&
    Number.isFinite(estimate.quota) &&
    Number.isFinite(estimate.usage) &&
    song.fileSize > 0
  ) {
    const remaining = estimate.quota - estimate.usage
    if (remaining < song.fileSize * 1.1) {
      throw new Error(
        'Not enough browser storage space left. Clear some offline songs first.',
      )
    }
  }

  const signedUrl = await getSignedStorageUrl('songs', song.storagePath, {
    forceRefresh: true,
  })
  if (!signedUrl) {
    throw new Error('Unable to obtain stream URL for offline download.')
  }

  const response = await fetch(signedUrl)
  if (!response.ok) {
    throw new Error(`Failed to download audio (${response.status}).`)
  }

  const audioBlob = await response.blob()
  const db = await openOfflineDb()

  try {
    await runTx(db, 'readwrite', (store) =>
      store.put({
        cacheKey: makeCacheKey(userId, song.id),
        userId,
        songId: song.id,
        audioBlob,
        fileSize: audioBlob.size || song.fileSize || 0,
        mimeType: audioBlob.type || song.mimeType || 'audio/mpeg',
        savedAt: new Date().toISOString(),
      }),
    )
    return { alreadySaved: false, fileSize: audioBlob.size || song.fileSize || 0 }
  } catch (err) {
    if (err?.name === 'QuotaExceededError') {
      throw new Error(
        'Device storage quota exceeded. Remove older offline tracks and retry.',
      )
    }
    throw err
  } finally {
    db.close()
  }
}

export async function removeOfflineTrack(userId, songId) {
  if (!userId || !songId || typeof indexedDB === 'undefined') return
  const db = await openOfflineDb()
  try {
    await runTx(db, 'readwrite', (store) =>
      store.delete(makeCacheKey(userId, songId)),
    )
  } finally {
    db.close()
  }
}

/**
 * Deletes all offline tracks belonging to the given user (used on logout & Clear All).
 */
export async function clearUserOfflineTracks(userId) {
  if (!userId || typeof indexedDB === 'undefined') return
  const db = await openOfflineDb()
  try {
    const keys = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const index = tx.objectStore(STORE_NAME).index('userId')
      const req = index.getAllKeys(userId)
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => reject(req.error)
    })

    if (keys.length === 0) return

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      for (const key of keys) {
        store.delete(key)
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function getBrowserStorageEstimate() {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== 'function'
  ) {
    return null
  }
  try {
    return await navigator.storage.estimate()
  } catch {
    return null
  }
}
