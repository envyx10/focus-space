import { describe, expect, it } from 'vitest'
import { parsePodcastUrl } from './podcastUrl'

describe('parsePodcastUrl', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&iv_load_policy=3&enablejsapi=1'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&iv_load_policy=3&enablejsapi=1'],
    ['  https://m.youtube.com/live/dQw4w9WgXcQ  ', 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&iv_load_policy=3&enablejsapi=1'],
    ['https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG', 'youtube', 'https://www.youtube-nocookie.com/embed/videoseries?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG&rel=0&iv_load_policy=3&enablejsapi=1'],
    ['https://podcasts.apple.com/es/podcast/the-daily/id1200361736?i=1000650000000', 'apple', 'https://embed.podcasts.apple.com/es/podcast/the-daily/id1200361736?i=1000650000000', true],
    ['https://podcasts.apple.com/us/podcast/the-daily/id1200361736', 'apple', 'https://embed.podcasts.apple.com/us/podcast/the-daily/id1200361736', false],
  ])('accepts %s', (input, kind, src, compact?: boolean) => {
    expect(parsePodcastUrl(input)).toEqual({ kind, src, compact })
  })

  // Every type Spotify embeds, bare, localised (intl-xx) and with the share tracker (?si=); only a song is compact.
  const SPOTIFY = [
    ['track', '5PrIYKbRRWJ8abUAlPj4Jt'],
    ['album', '4aawyAB9vmqN3uQ7FjRGTy'],
    ['playlist', '37i9dQZF1DWWQRwui0ExPn'],
    ['artist', '0OdUWJ0sBjDrqHygGUXeCF'],
    ['episode', '4rOoJ6Egrf8K2IrywzwOMk'],
    ['show', '2MAi0BvDc6GTFvKFPXnkCL'],
  ]
  it.each(SPOTIFY.flatMap(([type, id]) => [`/${type}/${id}`, `/intl-es/${type}/${id}`, `/${type}/${id}?si=f1f304b21adc4e1e`].map((path) => [path, type, id])))(
    'accepts Spotify %s',
    (path, type, id) => {
      expect(parsePodcastUrl(`https://open.spotify.com${path}`)).toEqual({ kind: 'spotify', src: `https://open.spotify.com/embed/${type}/${id}`, compact: type === 'track' })
    },
  )

  it.each([
    '',
    'not a url',
    'http://www.youtube.com/watch?v=dQw4w9WgXcQ', // not https
    'javascript:alert(1)',
    'https://evil.com/watch?v=dQw4w9WgXcQ', // host not allowed
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
    'https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/@channel',
    'https://open.spotify.com/user/4rOoJ6Egrf8K2IrywzwOMk', // not something the embed plays
    'https://open.spotify.com/track/short',
    'https://open.spotify.com/intl-es/',
    'https://open.spotify.com/episode/../../x',
    'https://open.spotify.com/track/../../x',
    'https://podcasts.apple.com/es/podcast/the-daily/id1200361736?i=1"onload=x',
    'https://podcasts.apple.com/es/browse',
  ])('rejects %s', (input) => {
    expect(parsePodcastUrl(input)).toBeNull()
  })
})
