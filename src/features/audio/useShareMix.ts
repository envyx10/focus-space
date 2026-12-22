import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { formatMix, type Mix } from './mixLink'

const MESSAGE_MS = 2500

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // No clipboard API over plain http (a self-hosted copy on the local network): the old way still works there.
    const back = document.activeElement as HTMLElement | null
    const box = document.createElement('textarea')
    box.value = text
    box.readOnly = true
    box.style.cssText = 'position:fixed;top:0;opacity:0'
    document.body.append(box)
    box.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      box.remove()
      back?.focus()
    }
  }
}

/**
 * Shares a mix as a link: the system's share sheet on touch devices, the clipboard elsewhere (desktop browsers have a
 * share dialog too, but copying is what people expect there). `message` says how the copy went, for a moment.
 */
export function useShareMix() {
  const t = useT()
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const share = useCallback(async (mix: Mix, name?: string) => {
    const url = formatMix(mix, name)
    if (typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: name ? `${name} · Focus/Space` : 'Focus/Space', url })
        return
      } catch (e) {
        // the sheet was closed without sharing; any other failure falls back to copying
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    const ok = await copy(url)
    clearTimeout(timer.current)
    setResult(ok ? 'copied' : 'failed')
    timer.current = setTimeout(() => setResult(null), MESSAGE_MS)
  }, [])

  return { share, message: result && t(result === 'copied' ? 'mix.copied' : 'mix.copyFailed') }
}
