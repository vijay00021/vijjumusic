/**
 * Formats an ISO date into a readable day bucket (Today, Yesterday, or locale date).
 */
export function formatHistoryDateHeading(isoString) {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Unknown Date'

  const now = new Date()
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  )
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  )
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (24 * 60 * 60 * 1000),
  )

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  })
}

export function formatTimeOfDay(isoString) {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Groups listening history entries by local calendar date, keeping newest first.
 */
export function groupHistoryByDate(historyEntries, songMap) {
  const groups = []
  const byKey = new Map()

  for (const entry of historyEntries || []) {
    const song = songMap.get(entry.songId)
    if (!song) continue

    const date = new Date(entry.playedAt)
    const key = Number.isNaN(date.getTime())
      ? 'unknown'
      : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

    if (!byKey.has(key)) {
      const group = {
        key,
        heading: formatHistoryDateHeading(entry.playedAt),
        items: [],
      }
      byKey.set(key, group)
      groups.push(group)
    }

    byKey.get(key).items.push({
      id: entry.id,
      playedAt: entry.playedAt,
      song,
    })
  }

  return groups
}

/**
 * Computes real listening statistics strictly from recorded history & song metadata.
 */
export function computeListeningStats(historyEntries, songs) {
  const songMap = new Map((songs || []).map((s) => [s.id, s]))
  const now = Date.now()
  const ms7Days = 7 * 24 * 60 * 60 * 1000
  const ms30Days = 30 * 24 * 60 * 60 * 1000

  let totalPlaysFromHistory = 0
  let totalListeningSeconds = 0
  let playsLast7Days = 0
  let playsLast30Days = 0

  const songPlayCounts = new Map()
  const artistCounts = new Map()
  const albumCounts = new Map()

  // Seed daily buckets for the last 7 days
  const dailyBuckets = []
  const dailyMap = new Map()
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now - offset * 24 * 60 * 60 * 1000)
    const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const bucket = {
      key: dayKey,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      plays: 0,
    }
    dailyBuckets.push(bucket)
    dailyMap.set(dayKey, bucket)
  }

  for (const entry of historyEntries || []) {
    const song = songMap.get(entry.songId)
    if (!song) continue

    totalPlaysFromHistory += 1
    totalListeningSeconds += song.duration || 0

    const playedMs = new Date(entry.playedAt).getTime()
    if (!Number.isNaN(playedMs)) {
      const age = now - playedMs
      if (age <= ms7Days) playsLast7Days += 1
      if (age <= ms30Days) playsLast30Days += 1

      const d = new Date(playedMs)
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (dailyMap.has(dayKey)) {
        dailyMap.get(dayKey).plays += 1
      }
    }

    songPlayCounts.set(song.id, (songPlayCounts.get(song.id) || 0) + 1)

    const artistName = song.artist || 'Unknown Artist'
    if (!artistCounts.has(artistName)) {
      artistCounts.set(artistName, {
        name: artistName,
        plays: 0,
        seconds: 0,
        artworkUrl: song.artworkUrl,
      })
    }
    const artistStats = artistCounts.get(artistName)
    artistStats.plays += 1
    artistStats.seconds += song.duration || 0

    const albumName = song.album || 'Singles'
    if (!albumCounts.has(albumName)) {
      albumCounts.set(albumName, {
        name: albumName,
        artist: artistName,
        plays: 0,
        seconds: 0,
        artworkUrl: song.artworkUrl,
      })
    }
    const albumStats = albumCounts.get(albumName)
    albumStats.plays += 1
    albumStats.seconds += song.duration || 0
  }

  const mostPlayedSongs = (songs || [])
    .map((song) => ({
      song,
      plays: Math.max(song.playCount || 0, songPlayCounts.get(song.id) || 0),
    }))
    .filter((item) => item.plays > 0)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 6)

  const favouriteArtists = Array.from(artistCounts.values())
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .slice(0, 5)

  const mostPlayedAlbums = Array.from(albumCounts.values())
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .slice(0, 5)

  return {
    totalListeningSeconds,
    totalTracksPlayed: totalPlaysFromHistory,
    playsLast7Days,
    playsLast30Days,
    dailyBuckets,
    mostPlayedSongs,
    favouriteArtists,
    mostPlayedAlbums,
  }
}
