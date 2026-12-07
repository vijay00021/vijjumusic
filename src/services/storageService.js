import { isSupabaseConfigured, supabase } from '../lib/supabase'

const SIGNED_URL_TTL_SECONDS = 3600 // 1 hour
const REFRESH_MARGIN_MS = 120 * 1000 // Refresh 2 minutes before expiry
const signedUrlCache = new Map()

export async function getSignedStorageUrlWithMeta(
  bucket,
  path,
  { forceRefresh = false } = {},
) {
  if (!path) return null
  if (!isSupabaseConfigured || !supabase) return null

  const cacheKey = `${bucket}:${path}`
  const cached = signedUrlCache.get(cacheKey)
  if (
    !forceRefresh &&
    cached &&
    cached.expiresAt - Date.now() > REFRESH_MARGIN_MS
  ) {
    return { url: cached.url, expiresAt: cached.expiresAt }
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS)

  if (error || !data?.signedUrl) {
    throw new Error(
      error?.message || `Unable to generate signed URL for ${bucket}/${path}`,
    )
  }

  const expiresAt = Date.now() + SIGNED_URL_TTL_SECONDS * 1000
  signedUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt,
  })

  return { url: data.signedUrl, expiresAt }
}

/**
 * Generates or returns a cached short-lived signed URL for a private Storage object.
 * Never persists signed URLs to PostgreSQL.
 */
export async function getSignedStorageUrl(
  bucket,
  path,
  { forceRefresh = false } = {},
) {
  const result = await getSignedStorageUrlWithMeta(bucket, path, {
    forceRefresh,
  })
  return result?.url || null
}

/**
 * Batch-generates signed URLs for multiple storage paths in a single request.
 */
export async function getSignedStorageUrlsBatch(bucket, paths) {
  const resultMap = new Map()
  if (!isSupabaseConfigured || !supabase || !Array.isArray(paths)) {
    return resultMap
  }

  const missing = []
  for (const path of new Set(paths.filter(Boolean))) {
    const cacheKey = `${bucket}:${path}`
    const cached = signedUrlCache.get(cacheKey)
    if (cached && cached.expiresAt - Date.now() > REFRESH_MARGIN_MS) {
      resultMap.set(path, cached.url)
    } else {
      missing.push(path)
    }
  }

  if (missing.length === 0) return resultMap

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(missing, SIGNED_URL_TTL_SECONDS)

  if (error || !Array.isArray(data)) {
    return resultMap
  }

  for (const item of data) {
    if (item?.path && item?.signedUrl && !item.error) {
      signedUrlCache.set(`${bucket}:${item.path}`, {
        url: item.signedUrl,
        expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
      })
      resultMap.set(item.path, item.signedUrl)
    }
  }

  return resultMap
}

/**
 * Uploads a Blob/File to a private Supabase Storage bucket using a signed upload URL
 * and XMLHttpRequest so callers receive accurate byte-level progress updates.
 */
export async function uploadFileWithProgress(
  bucket,
  path,
  fileBody,
  { contentType, onProgress } = {},
) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.')
  }

  const { data: signedData, error: signError } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(path)

  if (signError || !signedData?.signedUrl) {
    throw new Error(
      signError?.message || `Failed to authorize upload to ${bucket}.`,
    )
  }

  const uploadFile =
    fileBody instanceof File
      ? new File([fileBody], fileBody.name, {
          type: contentType || fileBody.type || 'application/octet-stream',
        })
      : new Blob([fileBody], {
          type: contentType || fileBody.type || 'application/octet-stream',
        })

  const formData = new FormData()
  formData.append('cacheControl', '3600')
  formData.append('', uploadFile)

  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', signedData.signedUrl, true)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.round((event.loaded / event.total) * 100)
        onProgress(pct)
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        resolve()
        return
      }
      let message = `Storage upload failed (${xhr.status})`
      try {
        const parsed = JSON.parse(xhr.responseText)
        if (parsed?.message || parsed?.error) {
          message = parsed.message || parsed.error
        }
      } catch {
        // Ignore non-JSON error body
      }
      reject(new Error(message))
    }

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file to Supabase Storage.'))
    }

    xhr.onabort = () => {
      reject(new Error('Upload was cancelled.'))
    }

    xhr.send(formData)
  })

  return path
}

/**
 * Deletes one or more private objects from a Supabase Storage bucket.
 */
export async function removeStorageFiles(bucket, paths) {
  const validPaths = (paths || []).filter(Boolean)
  if (!isSupabaseConfigured || !supabase || validPaths.length === 0) return

  for (const path of validPaths) {
    invalidateSignedUrl(bucket, path)
  }

  const { error } = await supabase.storage.from(bucket).remove(validPaths)
  if (error) {
    throw new Error(error.message || `Failed to remove file from ${bucket}`)
  }
}

export function invalidateSignedUrl(bucket, path) {
  if (!path) return
  signedUrlCache.delete(`${bucket}:${path}`)
}

export function clearSignedUrlCache() {
  signedUrlCache.clear()
}
