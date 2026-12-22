import { useRef, useState, type FormEvent } from 'react'
import { MAX_SCENES, SCENE_NAME_MAX, type Scene } from '@/features/prefs/prefs'
import { useT } from '@/i18n'
import { useDismiss } from '@/shared/hooks/useDismiss'
import Icon from '@/shared/ui/Icon'
import './mixes.css'

type Props = {
  scenes: Scene[]
  /** Nothing is playing, so there is no mix to save. */
  silent: boolean
  onSave: (name: string) => void
  onApply: (name: string) => void
  onDelete: (name: string) => void
}

/** The saved mixes beside the desktop mixer: a star that opens them, to play one with a click or save the current one. */
export default function MixesMenu({ scenes, silent, onSave, onApply, onDelete }: Props) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useDismiss(root, open, () => {
    // Closing removes the focused control: the keyboard goes back to the button instead of the page.
    if (root.current?.contains(document.activeElement)) button.current?.focus()
    setOpen(false)
  })

  const clean = name.trim()
  // Saving over the limit would silently drop the oldest mix; replacing one of the same name is fine.
  const full = scenes.length >= MAX_SCENES && !scenes.some((s) => s.name === clean)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!clean || silent || full) return
    onSave(clean)
    setName('')
    // With no name the Save button is disabled and would drop the focus onto the page.
    input.current?.focus()
  }

  return (
    <div className="mxs" ref={root}>
      <button ref={button} className="mx-rail-btn" aria-expanded={open} aria-haspopup="dialog" aria-label={t('mix.mine')} title={t('mix.mine')} onClick={() => setOpen((o) => !o)}>
        <Icon name="star" />
      </button>
      {open && (
        <div className="mxs-panel" role="dialog" aria-label={t('mix.mine')} ref={panel} tabIndex={-1}>
          <div className="lbl">{t('mix.mine')}</div>
          {scenes.length > 0 ? (
            <ul className="mxs-list">
              {scenes.map((s) => (
                <li key={s.name}>
                  <button className="mxs-apply" title={t('settings.mixApply')} onClick={() => onApply(s.name)}>
                    {s.name}
                  </button>
                  <button
                    className="mxs-x"
                    aria-label={t('settings.mixDelete', { name: s.name })}
                    title={t('tasks.delete')}
                    onClick={() => {
                      // Its row goes away with the focus in it: the keyboard stays in the panel.
                      panel.current?.focus()
                      onDelete(s.name)
                    }}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mxs-note">{t('mix.mineEmpty')}</p>
          )}
          <form className="mxs-form" onSubmit={save}>
            <input ref={input} value={name} maxLength={SCENE_NAME_MAX} placeholder={t('settings.mixName')} aria-label={t('settings.mixLabel')} onChange={(e) => setName(e.target.value)} />
            <button type="submit" disabled={!clean || silent || full}>
              {t('settings.mixSave')}
            </button>
          </form>
          <p className="mxs-note" role="status">
            {silent ? t('mix.saveEmpty') : full ? t('mix.full', { n: MAX_SCENES }) : ''}
          </p>
        </div>
      )}
    </div>
  )
}
