import { useEffect, useState } from 'react'
import { fetchWeather, type Now } from './api'

/**
 * The weather where the device is, or null. Called once in App: the header and the phone's clock panel share it.
 * `on`: the switch in Settings, off until someone turns it on: it sends the location to Open-Meteo.
 */
export function useWeather(on: boolean): Now | null {
  const [now, setNow] = useState<Now | null>(null)

  useEffect(() => {
    // Older versions stored a town looked up from the IP; nothing reads it any more.
    try {
      localStorage.removeItem('focus-space:place')
    } catch {
      // storage unavailable: nothing to clean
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

  return on ? now : null
}
