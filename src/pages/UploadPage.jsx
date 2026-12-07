import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileAudio,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import Artwork from '../components/common/Artwork'
import { isSupabaseConfigured } from '../lib/supabase'
import { extractAudioMetadata } from '../services/metadataService'
import {
  findDuplicateSongHashes,
  uploadSongTrack,
  validateMp3File,
} from '../services/songService'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatBytes, formatDuration } from '../utils/formatters'

export default function UploadPage() {
  const user = useAuthStore((s) => s.user)
  const addUploadedSong = useLibraryStore((s) => s.addUploadedSong)
  const playSong = usePlayerStore((s) => s.playSong)

  const [items, setItems] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [isBatchUploading, setIsBatchUploading] = useState(false)
  const itemsRef = useRef([])

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  // Revoke any local artwork preview object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.artworkPreviewUrl) {
          URL.revokeObjectURL(item.artworkPreviewUrl)
        }
      }
    }
  }, [])

  const updateItem = (localId, patch) => {
    setItems((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    )
  }

  const handleFiles = async (fileList) => {
    const incoming = Array.from(fileList || [])
    if (incoming.length === 0) return

    const initialBatch = incoming.map((file) => {
      const validationError = validateMp3File(file)
      return {
        localId: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        status: validationError ? 'invalid' : 'parsing',
        stage: validationError ? 'Validation failed' : 'Extracting ID3 metadata...',
        progress: 0,
        error: validationError,
        fileHash: null,
        title: file.name.replace(/\.mp3$/i, '').trim(),
        artist: 'Unknown Artist',
        album: 'Singles',
        year: '',
        duration: 0,
        artworkBlob: null,
        artworkPreviewUrl: null,
        uploadedSong: null,
      }
    })

    setItems((prev) => [...prev, ...initialBatch])

    const validEntries = initialBatch.filter((item) => item.status === 'parsing')
    if (validEntries.length === 0) return

    const parsedResults = await Promise.all(
      validEntries.map(async (entry) => {
        try {
          const meta = await extractAudioMetadata(entry.file)
          return { localId: entry.localId, meta, error: null }
        } catch (err) {
          return {
            localId: entry.localId,
            meta: null,
            error: err.message || 'Could not parse MP3 metadata.',
          }
        }
      }),
    )

    // Check duplicates against Supabase library & current staged queue
    let cloudDuplicates = new Map()
    const candidateHashes = parsedResults
      .map((r) => r.meta?.fileHash)
      .filter(Boolean)

    if (user?.id && candidateHashes.length > 0) {
      try {
        cloudDuplicates = await findDuplicateSongHashes(user.id, candidateHashes)
      } catch {
        // Upload step still enforces DB unique constraint if check fails
      }
    }

    const seenHashes = new Set(
      itemsRef.current.map((i) => i.fileHash).filter(Boolean),
    )

    for (const res of parsedResults) {
      if (res.error || !res.meta) {
        updateItem(res.localId, {
          status: 'error',
          stage: 'Metadata error',
          error: res.error || 'Failed to read MP3 tags.',
        })
        continue
      }

      const { meta } = res
      const cloudDup = cloudDuplicates.get(meta.fileHash)
      const batchDup = seenHashes.has(meta.fileHash)
      seenHashes.add(meta.fileHash)

      if (cloudDup || batchDup) {
        updateItem(res.localId, {
          ...meta,
          status: 'duplicate',
          stage: 'Duplicate detected',
          error: cloudDup
            ? `Already uploaded as "${cloudDup.title}"`
            : 'Duplicate file already staged in this upload list',
        })
        continue
      }

      updateItem(res.localId, {
        ...meta,
        status: 'ready',
        stage: 'Ready to upload',
        error: null,
      })
    }
  }

  const uploadSingleItem = async (item) => {
    if (!isSupabaseConfigured || !user?.id) {
      updateItem(item.localId, {
        status: 'error',
        stage: 'Authentication required',
        error: 'Sign in with a configured Supabase project to upload files.',
      })
      return
    }

    updateItem(item.localId, {
      status: 'uploading',
      stage: 'Preparing upload...',
      progress: 2,
      error: null,
    })

    try {
      const uploadedSong = await uploadSongTrack({
        userId: user.id,
        file: item.file,
        metadata: {
          title: item.title,
          artist: item.artist,
          album: item.album,
          year: item.year,
          duration: item.duration,
        },
        artworkBlob: item.artworkBlob,
        fileHash: item.fileHash,
        onProgress: ({ stage, percent }) => {
          updateItem(item.localId, { stage, progress: percent })
        },
      })

      addUploadedSong(uploadedSong)
      updateItem(item.localId, {
        status: 'uploaded',
        stage: 'Uploaded to private cloud',
        progress: 100,
        error: null,
        uploadedSong,
      })
    } catch (err) {
      updateItem(item.localId, {
        status: 'error',
        stage: 'Upload failed',
        progress: 0,
        error: err.message || 'Upload failed. Any partial files were cleaned up.',
      })
    }
  }

  const handleUploadAll = async () => {
    const readyItems = itemsRef.current.filter((i) => i.status === 'ready')
    if (readyItems.length === 0) return

    setIsBatchUploading(true)
    try {
      for (const item of readyItems) {
        await uploadSingleItem(item)
      }
    } finally {
      setIsBatchUploading(false)
    }
  }

  const removeStagedItem = (localId) => {
    setItems((prev) => {
      const target = prev.find((i) => i.localId === localId)
      if (target?.artworkPreviewUrl) {
        URL.revokeObjectURL(target.artworkPreviewUrl)
      }
      return prev.filter((i) => i.localId !== localId)
    })
  }

  const clearCompleted = () => {
    setItems((prev) => {
      for (const item of prev) {
        if (item.status === 'uploaded' && item.artworkPreviewUrl) {
          URL.revokeObjectURL(item.artworkPreviewUrl)
        }
      }
      return prev.filter((i) => i.status !== 'uploaded')
    })
  }

  const readyCount = items.filter((i) => i.status === 'ready').length
  const uploadedCount = items.filter((i) => i.status === 'uploaded').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
            Upload Music
          </h2>
          <p className="text-sm text-zinc-400">
            Drop MP3 files to extract ID3 tags and cover art, edit metadata, and
            upload securely to private Supabase Storage.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            {uploadedCount > 0 && (
              <button
                type="button"
                onClick={clearCompleted}
                className="rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Clear Completed
              </button>
            )}
            {readyCount > 0 && (
              <button
                type="button"
                disabled={isBatchUploading}
                onClick={handleUploadAll}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
              >
                {isBatchUploading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Upload All ({readyCount})
              </button>
            )}
          </div>
        )}
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition ${
          isDragging
            ? 'border-emerald-400 bg-emerald-500/10'
            : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-900/70'
        }`}
      >
        <input
          type="file"
          multiple
          accept=".mp3,audio/mpeg"
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <div className="mb-3.5 flex h-13 w-13 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="text-base font-semibold text-white">
          Drop MP3 files here or click to browse
        </p>
        <p className="mt-1.5 text-xs text-zinc-400">
          Auto-extracts ID3 metadata &amp; artwork • Telugu Unicode supported •
          Max 50 MB per MP3
        </p>
      </label>

      {items.length > 0 && (
        <section className="space-y-4">
          {items.map((item) => {
            const isEditable =
              item.status === 'ready' || item.status === 'error'
            return (
              <div
                key={item.localId}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="flex items-center gap-3.5 sm:block">
                    <Artwork
                      src={item.artworkPreviewUrl}
                      alt={item.title}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1 sm:hidden">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.file.name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {formatBytes(item.file.size)} •{' '}
                        {formatDuration(item.duration)}
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="hidden items-center justify-between gap-2 sm:flex">
                      <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-400">
                        <FileAudio className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="truncate font-medium text-zinc-200">
                          {item.file.name}
                        </span>
                        <span>•</span>
                        <span>{formatBytes(item.file.size)}</span>
                        <span>•</span>
                        <span>{formatDuration(item.duration)}</span>
                      </div>

                      <StatusBadge status={item.status} stage={item.stage} />
                    </div>

                    <div className="sm:hidden">
                      <StatusBadge status={item.status} stage={item.stage} />
                    </div>

                    {/* Editable Metadata Grid */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-400">
                          Title
                        </label>
                        <input
                          type="text"
                          disabled={!isEditable}
                          value={item.title}
                          onChange={(e) =>
                            updateItem(item.localId, { title: e.target.value })
                          }
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60 disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-400">
                          Artist
                        </label>
                        <input
                          type="text"
                          disabled={!isEditable}
                          value={item.artist}
                          onChange={(e) =>
                            updateItem(item.localId, { artist: e.target.value })
                          }
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60 disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-400">
                          Album / Movie
                        </label>
                        <input
                          type="text"
                          disabled={!isEditable}
                          value={item.album}
                          onChange={(e) =>
                            updateItem(item.localId, { album: e.target.value })
                          }
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60 disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-400">
                          Year
                        </label>
                        <input
                          type="number"
                          min="1900"
                          max="2100"
                          disabled={!isEditable}
                          value={item.year}
                          onChange={(e) =>
                            updateItem(item.localId, { year: e.target.value })
                          }
                          placeholder="Optional"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60 disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {/* Progress Bar */}
                    {(item.status === 'uploading' ||
                      item.status === 'uploaded') && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <span>{item.stage}</span>
                          <span className="font-mono">{item.progress}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-200"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Error or Duplicate Feedback */}
                    {item.error && (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>{item.error}</span>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {item.status === 'uploaded' && item.uploadedSong && (
                        <button
                          type="button"
                          onClick={() => playSong(item.uploadedSong.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Play Now
                        </button>
                      )}

                      {item.status === 'ready' && (
                        <button
                          type="button"
                          disabled={isBatchUploading}
                          onClick={() => uploadSingleItem(item)}
                          className="rounded-full bg-emerald-400 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-50"
                        >
                          Upload
                        </button>
                      )}

                      {item.status === 'error' && item.fileHash && (
                        <button
                          type="button"
                          disabled={isBatchUploading}
                          onClick={() => uploadSingleItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}

                      {item.status !== 'uploading' && (
                        <button
                          type="button"
                          onClick={() => removeStagedItem(item.localId)}
                          aria-label={`Remove ${item.file.name}`}
                          className="inline-flex items-center gap-1 rounded-full border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-rose-500/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}

function StatusBadge({ status, stage }) {
  if (status === 'parsing' || status === 'uploading') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-300">
        <Loader2 className="h-3 w-3 animate-spin" />
        {stage}
      </span>
    )
  }

  if (status === 'uploaded') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        Uploaded
      </span>
    )
  }

  if (status === 'ready') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        Ready
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-300">
      <AlertCircle className="h-3 w-3" />
      {stage}
    </span>
  )
}
