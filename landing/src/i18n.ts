import { LANG_KEY, loadLang, type Lang } from '@/i18n/translate'
import { writeJSON } from '@/shared/lib/storage'

/** The app's own rule and the app's own choice: picked here, the app opens in the same language, and the other way round. */
export const LANG: Lang = loadLang()

/** Both languages side by side where the text is used: the page is one long piece of copy, read and edited in place. */
export const tr = <T,>(es: T, en: T): T => (LANG === 'es' ? es : en)

/** The page is written once, as it loads: another language is another load. */
export function setLang(lang: Lang) {
  writeJSON(LANG_KEY, lang)
  location.reload()
}

document.documentElement.lang = LANG
if (LANG === 'en') document.title = 'Focus/Space — Pomodoro, ambient sounds and lofi to focus'
