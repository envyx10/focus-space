import { useEffect, useState } from 'react'
import { fetchWeather, type Now } from './api'

/** Whether the browser already lets us know where it is, without asking. */
async function alreadyAllowed(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'
  } catch {
    return false
  }
}

/**
 * The weather where the device is, or null. Called once in App: the header and the phone's clock panel share it.
 * `wanted`: what Settings says; null is "never said", and then only a browser that had already given permission shows
 * it, so nobody is asked for their location just for opening the app.
 */
export function useWeather(wanted: boolean | null): { now: Now | null; on: boolean } {
  const [now, setNow] = useState<Now | null>(null)
  const [allowed, setAllowed] = useState(false)
  const on = wanted ?? allowed

  useEffect(() => {
    // Older versions stored a town looked up from the IP; nothing reads it any more.
    try {
      localStorage.removeItem('focus-space:place')
    } catch {
      // storage unavailable: nothing to clean
    }
    let alive = true
    void alreadyAllowed().then((yes) => alive && setAllowed(yes))
    return () => {
      alive = false
    }
  }, [])

  // Locates again on every refresh, so a laptop that moved shows the weather where it is now.
  useEffect(() => {
    if (!on) return
    let alive = true
    const load = () =>
      fetchWeather()
        .then((n) => alive && n && setNow(n))
        .catch(() => {}) // offline: keep the last reading
    void load()
    const id = setInterval(load, 30 * 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [on])

  return { now: on ? now : null, on }
}
