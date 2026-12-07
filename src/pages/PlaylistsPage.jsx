import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListMusic, Loader2, Plus, X } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import { CardGridSkeleton } from '../components/common/Skeletons'
import MediaCard from '../components/library/MediaCard'
import PlaylistArtwork from '../components/library/PlaylistArtwork'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatDuration } from '../utils/formatters'

export default function PlaylistsPage() {
  const navigate = useNavigate()
  const songs = useLibraryStore((s) => s.songs)
  const playlists = useLibraryStore((s) => s.playlists)
  const isLoading = useLibraryStore((s) => s.isLoading)
  const createPlaylist = useLibraryStore((s) => s.createPlaylist)
  const playList = usePlayerStore((s) => s.playList)

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const songMap = new Map(songs.map((s) => [s.id, s]))

  const handleCreate = async (e) => {
    e.preventDefault()
    setIsCreating(true)
    const created = await createPlaylist({ name, description })
    setIsCreating(false)
    if (!created) return
    setName('')
    setDescription('')
    setIsModalOpen(false)
    navigate(`/playlists/${created.id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
            Playlists
          </h2>
          <p className="text-sm text-zinc-400">
            {playlists.length} custom playlists
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
        >
          <Plus className="h-4 w-4" />
          New Playlist
        </button>
      </div>

      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : playlists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="No playlists yet"
          description="Create a playlist to organize Telugu melodies, workout tracks, or road trip mixes."
          action={
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
            >
              Create First Playlist
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {playlists.map((pl) => {
            const totalSeconds = pl.songIds.reduce(
              (sum, id) => sum + (songMap.get(id)?.duration || 0),
              0,
            )
            return (
              <MediaCard
                key={pl.id}
                title={pl.name}
                subtitle={`${pl.songIds.length} ${pl.songIds.length === 1 ? 'song' : 'songs'}${totalSeconds > 0 ? ` • ${formatDuration(totalSeconds)}` : ''}`}
                customArtwork={
                  <PlaylistArtwork playlist={pl} songs={songs} size="full" />
                }
                onClick={() => navigate(`/playlists/${pl.id}`)}
                onPlay={
                  pl.songIds.length > 0 ? () => playList(pl.songIds) : undefined
                }
              />
            )
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                Create Playlist
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Playlist Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., తెలుగు Acoustic Evenings"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mood, theme, or notes..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-50"
                >
                  {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
