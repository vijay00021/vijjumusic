import { parseBlob } from 'music-metadata'

const MAX_ARTWORK_DIM = 600

function stripMp3Extension(filename) {
  return String(filename || 'Untitled Track').replace(/\.mp3$/i, '').trim()
}

/**
 * Computes SHA-256 hex digest of a File for reliable duplicate upload detection.
 */
export async function computeFileHash(file) {
  const buffer = await file.arrayBuffer()
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Fallback duration probe using an offscreen Audio element when MP3 tags lack duration.
 */
function probeAudioDuration(file) {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'

    const cleanup = () => {
      audio.removeAttribute('src')
      audio.load()
      URL.revokeObjectURL(objectUrl)
    }

    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration)
        ? Math.round(audio.duration)
        : 0
      cleanup()
      resolve(dur)
    }

    audio.onerror = () => {
      cleanup()
      resolve(0)
    }

    audio.src = objectUrl
  })
}

/**
 * Compresses an image Blob/File via Canvas to save Supabase Storage & egress.
 */
export async function compressImageBlob(sourceBlob, maxDim = MAX_ARTWORK_DIM) {
  if (!sourceBlob) return null
  const objectUrl = URL.createObjectURL(sourceBlob)

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = reject
      image.src = objectUrl
    })

    const scale = Math.min(
      1,
      maxDim / Math.max(img.width || 1, img.height || 1),
    )
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return sourceBlob

    ctx.drawImage(img, 0, 0, width, height)

    const compressed = await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.84)
    })

    return compressed || sourceBlob
  } catch {
    return sourceBlob
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function compressArtworkPicture(picture) {
  if (!picture?.data) return null
  const sourceBlob = new Blob([picture.data], {
    type: picture.format || 'image/jpeg',
  })
  return compressImageBlob(sourceBlob, MAX_ARTWORK_DIM)
}

/**
 * Extracts ID3 tags, duration, SHA-256 hash, and compressed cover art from an MP3 File.
 */
export async function extractAudioMetadata(file) {
  let title = stripMp3Extension(file.name)
  let artist = 'Unknown Artist'
  let album = 'Singles'
  let year = ''
  let duration = 0
  let artworkBlob = null
  let artworkPreviewUrl = null

  const [fileHash, parsed] = await Promise.all([
    computeFileHash(file),
    parseBlob(file, { duration: true }).catch(() => null),
  ])

  if (parsed?.common) {
    const { common, format } = parsed
    if (common.title?.trim()) title = common.title.trim()
    if (common.artist?.trim()) {
      artist = common.artist.trim()
    } else if (Array.isArray(common.artists) && common.artists.length > 0) {
      artist = common.artists.join(', ').trim()
    }
    if (common.album?.trim()) album = common.album.trim()
    if (
      Number.isInteger(common.year) &&
      common.year >= 1900 &&
      common.year <= 2100
    ) {
      year = String(common.year)
    }
    if (Number.isFinite(format?.duration) && format.duration > 0) {
      duration = Math.round(format.duration)
    }
    if (Array.isArray(common.picture) && common.picture.length > 0) {
      artworkBlob = await compressArtworkPicture(common.picture[0])
      if (artworkBlob) {
        artworkPreviewUrl = URL.createObjectURL(artworkBlob)
      }
    }
  }

  if (!duration) {
    duration = await probeAudioDuration(file)
  }

  return {
    fileHash,
    title,
    artist,
    album,
    year,
    duration,
    artworkBlob,
    artworkPreviewUrl,
  }
}
