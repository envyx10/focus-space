import { useRef, useState } from 'react'
import { LANDING_ON } from '@/features/auth/flags'
import type { ChannelId } from '@/features/audio/channels'
import { playing } from '@/features/audio/mixLink'
import { useShareMix } from '@/features/audio/useShareMix'
import { ACCENT_NAMES, ACCENTS } from '@/features/prefs/accent'
import { TEXT_SCALES, type Prefs, type TextScale } from '@/features/prefs/prefs'
import { formatDuration, rangeMs, streak, type Stats } from '@/features/stats/stats'
import { chime, CHIMES, notificationsAllowed, notificationsSupported, type Chime } from '@/features/timer/alerts'
import { DEFAULT_CONFIG, type TimerConfig } from '@/features/timer/timer'
import { LIMITS } from '@/features/timer/timerStore'
import FeedbackCard from '@/features/notices/FeedbackCard'
import { FEEDBACK_ON } from '@/features/notices/survey'
import { LANGS, useI18n } from '@/i18n'
import { useBackLayer } from '@/shared/hooks/useBackLayer'
import { useDismiss } from '@/shared/hooks/useDismiss'
import { useFocusReturn } from '@/shared/hooks/useFocusReturn'
import Icon from '@/shared/ui/Icon'
import MixerSlots from './MixerSlots'
import { isCustomized, MIN, presetIndex, PRESETS, REPO_URL, SCALE_LABEL } from './options'
import { Group, Minutes, Segmented, Switch } from './SettingsControls'
import ShortcutList from './ShortcutList'
import { useNotifyToggle } from './useNotifyToggle'
import { isChristmasSeason } from '@/features/visual/season'
import './styles/index.css'

type Props = {
  prefs: Prefs
  config: TimerConfig
  stats: Stats
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfig: (c: TimerConfig) => void
  onChime: (v: number) => void
  onChimeSound: (s: Chime) => void
  onNotify: (on: boolean) => void
  onCalm: (on: boolean) => void
  onXmas: (on: boolean) => void
  onBreakGame: (on: boolean) => void
  onKeys: (on: boolean) => void
  onWeather: (on: boolean) => void
  onMuted: (on: boolean) => void
  onTextScale: (s: TextScale) => void
  onAccent: (hex: string) => void
  onSaveScene: (name: string) => void
  onApplyScene: (name: string) => void
  onDeleteScene: (name: string) => void
  onImmersive: () => void
  onSlots: (slots: ChannelId[]) => void
}

export default function SettingsMenu(p: Props) {
  const { t, lang, setLang } = useI18n()
  const { open, onOpenChange, config: cfg, prefs } = p
  const [sceneName, setSceneName] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const notify = useNotifyToggle(p.onNotify)
  const { share, message: shareMessage } = useShareMix()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  useDismiss(root, open, () => onOpenChange(false))
  // Opened with "?" the focus is anywhere on the page: it comes into the panel, and goes back when the panel closes.
  useFocusReturn(panel, open, () => opener.current)
  useBackLayer(open, () => onOpenChange(false))

  const setMin = (key: 'work' | 'short' | 'long', min: number) => p.onConfig({ ...cfg, [key]: min * MIN })
  const preset = presetIndex(cfg)
  const week = rangeMs(p.stats, p.today, 7)
  const today = p.stats[p.today]
  const breathWeek = rangeMs(p.stats, p.today, 7, 'breathMs')
  const days = streak(p.stats, p.today)
  const customized = isCustomized(cfg)

  return (
    <div className="set" ref={root}>
      <button ref={opener} className="set-btn" aria-expanded={open} aria-haspopup="dialog" title={t('settings.openHint')} onClick={() => onOpenChange(!open)}>
        {t('settings.open')}
        <Icon name="gear" />
      </button>
      {open && (
        <div ref={panel} className="set-panel" role="dialog" aria-label={t('settings.title')} tabIndex={-1}>
          <header className="set-head">
            <div>
              <div className="num">04</div>
              <div className="lbl">{t('settings.title')}</div>
            </div>
            <button className="set-close" onClick={() => onOpenChange(false)} aria-label={t('settings.closeLabel')} title={t('settings.closeHint')}>
              {t('settings.close')}
              <Icon name="close" />
            </button>
          </header>

          <Group title={t('settings.pomodoro')}>
            <div className="set-row">
              <span>{t('settings.rhythm')}</span>
              <span className="set-seg" role="group" aria-label={t('settings.presets')}>
                {PRESETS.map((x, i) => (
                  <button key={x.label} aria-pressed={preset === i} onClick={() => p.onConfig({ ...cfg, ...x.cfg })}>
                    {x.label}
                  </button>
                ))}
              </span>
            </div>
            <Minutes label={t('settings.focusMin')} value={cfg.work / MIN} limits={LIMITS.work} onCommit={(v) => setMin('work', v)} />
            <Minutes label={t('settings.shortMin')} value={cfg.short / MIN} limits={LIMITS.short} onCommit={(v) => setMin('short', v)} />
            <Minutes label={t('settings.longMin')} value={cfg.long / MIN} limits={LIMITS.long} onCommit={(v) => setMin('long', v)} />
            <Minutes label={t('settings.longEvery')} value={cfg.longEvery} limits={LIMITS.longEvery} onCommit={(v) => p.onConfig({ ...cfg, longEvery: v })} />
            <Switch label={t('settings.autoNext')} checked={cfg.autoNext} onChange={(on) => p.onConfig({ ...cfg, autoNext: on })} />
            <Switch label={t('settings.breakGame')} checked={prefs.breakGame} onChange={p.onBreakGame} />
            {customized && (
              <button className="set-act" onClick={() => p.onConfig(DEFAULT_CONFIG)}>
                {t('settings.reset')}
              </button>
            )}
          </Group>

          <Group title={t('settings.alerts')}>
            <label className="set-row set-stack">
              <span>
                {t('settings.chime')}
                <output>{prefs.chimeVolume === 0 ? t('settings.chimeOff') : `${Math.round(prefs.chimeVolume * 100)} %`}</output>
              </span>
              <input
                className="set-range"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(prefs.chimeVolume * 100)}
                style={{ ['--v' as string]: `${Math.round(prefs.chimeVolume * 100)}%` }}
                aria-label={t('settings.chimeLabel')}
                onChange={(e) => p.onChime(Number(e.target.value) / 100)}
              />
            </label>
            <div className="set-row set-stack">
              <span>{t('settings.chimeSound')}</span>
              <Segmented
                label={t('settings.chimeSound')}
                options={CHIMES}
                value={prefs.chimeSound}
                text={(s) => t(`chime.${s}`)}
                onChange={(s) => {
                  p.onChimeSound(s)
                  chime(prefs.chimeVolume, s)
                }}
              />
            </div>
            <button className="set-act" disabled={prefs.chimeVolume === 0} onClick={() => chime(prefs.chimeVolume, prefs.chimeSound)}>
              {t('settings.chimeTest')} →
            </button>
            <Switch
              label={t('settings.notify')}
              hint={notificationsSupported() ? undefined : t('settings.notifyNA')}
              checked={prefs.notify && notificationsAllowed()}
              disabled={!notificationsSupported()}
              onChange={notify.toggle}
            />
            <p className="set-note">{t('settings.notifyNote')}</p>
            {notify.message && (
              <p className="set-note set-warn" role="status">
                {notify.message}
              </p>
            )}
          </Group>

          <Group title={t('settings.screen')}>
            <div className="set-row">
              <span>{t('settings.language')}</span>
              <span className="set-seg" role="group" aria-label={t('settings.language')}>
                {LANGS.map((l) => (
                  <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>
                    {l.toUpperCase()}
                  </button>
                ))}
              </span>
            </div>
            <Switch label={t('settings.calm')} checked={prefs.calm} onChange={p.onCalm} />
            <Switch label={t('settings.weather')} hint={t('settings.weatherHint')} checked={prefs.weather} onChange={p.onWeather} />
            {isChristmasSeason() && <Switch label={t('settings.xmas')} checked={prefs.xmas} onChange={p.onXmas} />}
            <div className="set-row">
              <span>{t('settings.textSize')}</span>
              <Segmented label={t('settings.textSize')} options={TEXT_SCALES} value={prefs.textScale} text={(s: TextScale) => SCALE_LABEL[s]} onChange={p.onTextScale} />
            </div>
            <div className="set-row">
              <span>{t('settings.accent')}</span>
              <span className="set-accent" role="group" aria-label={t('settings.accent')}>
                {ACCENTS.map((c) => (
                  <button key={c} className="set-swatch" style={{ background: c }} aria-label={ACCENT_NAMES[c][lang]} title={ACCENT_NAMES[c][lang]} aria-pressed={prefs.accent === c} onClick={() => p.onAccent(c)} />
                ))}
                {/* A "+" square, not a colour square: it must not read as one more preset. A custom accent fills it. */}
                <label className="set-swatch set-color" title={t('settings.accentCustom')} data-on={!ACCENTS.some((c) => c === prefs.accent) || undefined}>
                  <input type="color" value={prefs.accent} aria-label={t('settings.accentCustom')} onChange={(e) => p.onAccent(e.target.value.toLowerCase())} />
                  <Icon name="plus" />
                </label>
              </span>
            </div>
            <button
              className="set-act"
              onClick={() => {
                onOpenChange(false)
                p.onImmersive()
              }}
            >
              {t('settings.immersive')}
            </button>
          </Group>

          <Group title={t('settings.sound')}>
            <Switch label={t('settings.muteAll')} checked={prefs.muted} onChange={p.onMuted} />
            <p className="set-note">{t('settings.slotsNote')}</p>
            <MixerSlots slots={prefs.slots} variants={prefs.variants} onSlots={p.onSlots} />
            <form
              className="set-row set-scene"
              onSubmit={(e) => {
                e.preventDefault()
                p.onSaveScene(sceneName)
                setSceneName('')
              }}
            >
              <input value={sceneName} maxLength={24} placeholder={t('settings.mixName')} aria-label={t('settings.mixLabel')} onChange={(e) => setSceneName(e.target.value)} />
              <button type="submit" disabled={!sceneName.trim()}>
                {t('settings.mixSave')}
              </button>
            </form>
            {prefs.scenes.map((s) => (
              <div className="set-row set-scene-item" key={s.name}>
                <button onClick={() => p.onApplyScene(s.name)} title={t('settings.mixApply')}>
                  {s.name}
                </button>
                <button className="set-x" disabled={playing(s).length === 0} aria-label={t('mix.shareNamed', { name: s.name })} title={t('mix.share')} onClick={() => void share(s, s.name)}>
                  <Icon name="share" />
                </button>
                <button className="set-x" aria-label={t('settings.mixDelete', { name: s.name })} title={t('tasks.delete')} onClick={() => p.onDeleteScene(s.name)}>
                  <Icon name="close" />
                </button>
              </div>
            ))}
            {prefs.scenes.length > 0 && (
              <p className="set-share-msg" role="status">
                {shareMessage}
              </p>
            )}
          </Group>

          <Group title={t('settings.stats')}>
            <dl className="set-list">
              <div>
                <dt>{t('settings.today')}</dt>
                <dd>
                  {formatDuration(today?.focusMs ?? 0)} · {t(today?.sessions === 1 ? 'settings.session' : 'settings.sessions', { n: today?.sessions ?? 0 })}
                </dd>
              </div>
              <div>
                <dt>{t('settings.week')}</dt>
                <dd>{formatDuration(week)}</dd>
              </div>
              <div>
                <dt>{t('settings.breathing')}</dt>
                <dd>{t('settings.breathingValue', { today: formatDuration(today?.breathMs ?? 0), week: formatDuration(breathWeek) })}</dd>
              </div>
              <div>
                <dt>{t('settings.streak')}</dt>
                <dd>
                  {t(days === 1 ? 'settings.day' : 'settings.days', { n: days })}
                </dd>
              </div>
            </dl>
          </Group>

          <Group title={t('settings.shortcuts')}>
            <Switch label={t('settings.keys')} hint={t('settings.keysHint')} checked={prefs.keys} onChange={p.onKeys} />
            <ShortcutList className="set-list set-keys" />
          </Group>

          {FEEDBACK_ON && (
            <Group title={t('notice.feedbackGroup')}>
              <FeedbackCard onOpen={() => onOpenChange(false)} />
            </Group>
          )}

          <Group title={t('settings.about')}>
            <p className="set-note">{t('settings.aboutNote')}</p>
            {LANDING_ON && (
              <a className="set-act" href="/conoce#top" target="_blank" rel="noopener">
                {t('settings.landing')}
              </a>
            )}
            <a className="set-act" href="/privacy" target="_blank" rel="noopener">
              {t('auth.privacy')}
            </a>
            <a className="set-act" href="/licenses.txt" target="_blank" rel="noopener">
              {t('settings.aboutLicenses')}
            </a>
            <a className="set-act" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              {t('settings.aboutSource')}
            </a>
            <a className="set-act" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              {t('settings.star')} →
            </a>
          </Group>
        </div>
      )}
    </div>
  )
}
