function makeCoverSvg(title, subtitle, from, to) {
  const safeTitle = String(title).replace(/[<>&"']/g, '')
  const safeSub = String(subtitle).replace(/[<>&"']/g, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${from}"/>
        <stop offset="100%" stop-color="${to}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <circle cx="320" cy="80" r="110" fill="rgba(255,255,255,0.08)"/>
    <circle cx="70" cy="340" r="140" fill="rgba(0,0,0,0.22)"/>
    <text x="32" y="295" font-family="system-ui, sans-serif" font-size="30" font-weight="700" fill="#ffffff">${safeTitle.slice(0, 18)}</text>
    <text x="32" y="334" font-family="system-ui, sans-serif" font-size="18" font-weight="500" fill="rgba(255,255,255,0.78)">${safeSub.slice(0, 26)}</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const SAMPLE_SONGS = [
  {
    id: 'song-1',
    title: 'సమయమా (Samayama)',
    artist: 'Anurag Kulkarni',
    album: 'Hi Nanna',
    year: 2023,
    duration: 214,
    fileSize: 5480000,
    createdAt: '2026-11-28T10:15:00Z',
    playCount: 28,
    artworkUrl: makeCoverSvg('సమయమా', 'Hi Nanna', '#0f766e', '#18181b'),
    lyrics:
      '[00:08.00] సమయమా నాతో నడవవే\n[00:16.00] మనసులో మాటై నిలవవే\n[00:25.00] ప్రతీ క్షణం కొత్త రాగమై\n[00:34.00] ఎదలో ఇలాగే వెలగవే',
  },
  {
    id: 'song-2',
    title: 'ఇంతందం (Inthandham)',
    artist: 'S. P. Charan',
    album: 'Sita Ramam',
    year: 2022,
    duration: 231,
    fileSize: 5920000,
    createdAt: '2026-11-27T18:40:00Z',
    playCount: 41,
    artworkUrl: makeCoverSvg('ఇంతందం', 'Sita Ramam', '#9f1239', '#1e1b4b'),
    lyrics:
      '[00:10.00] ఇంతందం దారి మళ్లిందా\n[00:18.00] భూమిపైకే చేరుకున్నదా',
  },
  {
    id: 'song-3',
    title: 'Midnight Horizon',
    artist: 'Kairo & The Echoes',
    album: 'Neon Drift',
    year: 2024,
    duration: 198,
    fileSize: 4860000,
    createdAt: '2026-11-26T09:10:00Z',
    playCount: 19,
    artworkUrl: makeCoverSvg('Midnight Horizon', 'Neon Drift', '#4338ca', '#09090b'),
    lyrics: '',
  },
  {
    id: 'song-4',
    title: 'కనులారా (Kanulaara)',
    artist: 'Sid Sriram',
    album: 'Monsoon Echoes',
    year: 2024,
    duration: 247,
    fileSize: 6350000,
    createdAt: '2026-11-25T14:22:00Z',
    playCount: 34,
    artworkUrl: makeCoverSvg('కనులారా', 'Monsoon Echoes', '#0e7490', '#18181b'),
    lyrics: '',
  },
  {
    id: 'song-5',
    title: 'Velvet Rain',
    artist: 'Nora Vance',
    album: 'After Hours Tape',
    year: 2023,
    duration: 185,
    fileSize: 4410000,
    createdAt: '2026-11-23T21:05:00Z',
    playCount: 15,
    artworkUrl: makeCoverSvg('Velvet Rain', 'After Hours Tape', '#6d28d9', '#18181b'),
    lyrics: '',
  },
  {
    id: 'song-6',
    title: 'తొలిప్రేమ రాగం (Tholi Prema Ragam)',
    artist: 'Karthik, Shreya Ghoshal',
    album: 'Melody Classics',
    year: 2021,
    duration: 263,
    fileSize: 6780000,
    createdAt: '2026-11-20T16:30:00Z',
    playCount: 24,
    artworkUrl: makeCoverSvg('తొలిప్రేమ', 'Melody Classics', '#b45309', '#18181b'),
    lyrics: '',
  },
  {
    id: 'song-7',
    title: 'Glass Skyline',
    artist: 'Kairo & The Echoes',
    album: 'Neon Drift',
    year: 2024,
    duration: 206,
    fileSize: 5120000,
    createdAt: '2026-11-18T11:50:00Z',
    playCount: 12,
    artworkUrl: makeCoverSvg('Glass Skyline', 'Neon Drift', '#4338ca', '#09090b'),
    lyrics: '',
  },
  {
    id: 'song-8',
    title: 'మౌనమేలనోయి (Mounamelanoyi)',
    artist: 'S. P. Balasubrahmanyam',
    album: 'Evergreen Telugu',
    year: 1995,
    duration: 279,
    fileSize: 7040000,
    createdAt: '2026-11-15T08:00:00Z',
    playCount: 53,
    artworkUrl: makeCoverSvg('మౌనమేలనోయి', 'Evergreen Telugu', '#047857', '#09090b'),
    lyrics: '',
  },
]

export const SAMPLE_LIKED_IDS = ['song-1', 'song-2', 'song-4', 'song-8']

export const SAMPLE_RECENT_IDS = ['song-1', 'song-3', 'song-2', 'song-8', 'song-5']

export const SAMPLE_PLAYLISTS = [
  {
    id: 'pl-telugu-chill',
    name: 'తెలుగు Chill & Melodies',
    description: 'Late-night Telugu acoustic & soulful favourites.',
    artworkUrl: makeCoverSvg('తెలుగు Chill', 'Personal Mix', '#0f766e', '#09090b'),
    songIds: ['song-1', 'song-2', 'song-4', 'song-6', 'song-8'],
    createdAt: '2026-11-20T10:00:00Z',
  },
  {
    id: 'pl-night-drive',
    name: 'Midnight Drive',
    description: 'Smooth synth & atmospheric tracks for highway runs.',
    artworkUrl: makeCoverSvg('Midnight Drive', 'Night Mix', '#4338ca', '#18181b'),
    songIds: ['song-3', 'song-7', 'song-5', 'song-1'],
    createdAt: '2026-11-18T19:00:00Z',
  },
  {
    id: 'pl-evergreen',
    name: 'Evergreen Gold',
    description: 'Timeless classics kept in private cloud storage.',
    artworkUrl: makeCoverSvg('Evergreen Gold', 'Classics', '#b45309', '#09090b'),
    songIds: ['song-8', 'song-6', 'song-2'],
    createdAt: '2026-11-12T12:00:00Z',
  },
]
