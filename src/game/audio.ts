/**
 * Centralized audio manager.
 *
 * All files live in public/assets/audio. Missing files are treated as silent:
 * the manager never logs, never throws, and keeps gameplay running normally.
 */

export type AudioKey =
  | 'background-music'
  | 'yarn-select'
  | 'yarn-pull'
  | 'yarn-collect'
  | 'tray-complete'
  | 'blocked-strand'
  | 'button-click'
  | 'level-complete'
  | 'coin-collect'
  | 'powerup-activate'

export type AudioSettings = {
  musicEnabled: boolean
  soundEnabled: boolean
  musicVolume: number
  soundVolume: number
}

export const AUDIO_ASSET_DIRECTORY = '/assets/audio/'
export const AUDIO_ASSETS: Record<AudioKey, string> = {
  'background-music': `${AUDIO_ASSET_DIRECTORY}background-music.mp3`,
  'yarn-select': `${AUDIO_ASSET_DIRECTORY}yarn-select.mp3`,
  'yarn-pull': `${AUDIO_ASSET_DIRECTORY}yarn-pull.mp3`,
  'yarn-collect': `${AUDIO_ASSET_DIRECTORY}yarn-collect.mp3`,
  'tray-complete': `${AUDIO_ASSET_DIRECTORY}tray-complete.mp3`,
  'blocked-strand': `${AUDIO_ASSET_DIRECTORY}blocked-strand.mp3`,
  'button-click': `${AUDIO_ASSET_DIRECTORY}button-click.mp3`,
  'level-complete': `${AUDIO_ASSET_DIRECTORY}level-complete.mp3`,
  'coin-collect': `${AUDIO_ASSET_DIRECTORY}coin-collect.mp3`,
  'powerup-activate': `${AUDIO_ASSET_DIRECTORY}powerup-activate.mp3`,
}

const EFFECT_POOL_SIZE = 2
const settings: AudioSettings = { musicEnabled: true, soundEnabled: true, musicVolume: 0.55, soundVolume: 0.8 }
const effectPools = new Map<AudioKey, HTMLAudioElement[]>()
const effectCursor = new Map<AudioKey, number>()
const failedAssets = new Set<AudioKey>()
let music: HTMLAudioElement | null = null
let initialized = false
let unlockInstalled = false
let audioUnlocked = false
let fadeRequest: number | null = null
let synthContext: AudioContext | null = null

function getSynthContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!synthContext) {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (AudioCtx) synthContext = new AudioCtx()
  }
  if (synthContext?.state === 'suspended') {
    synthContext.resume().catch(() => {})
  }
  return synthContext
}

function playSynthTone(frequency: number, duration: number, type: OscillatorType, gainPeak: number, endFrequency = frequency, delay = 0) {
  const ctx = getSynthContext()
  if (!ctx) return
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, now)
  if (endFrequency !== frequency) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + duration)
  }
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1950, now)
  filter.Q.setValueAtTime(0.7, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, gainPeak), now + Math.min(0.012, duration * 0.18))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.025)
}

function playSynthSfx(key: AudioKey) {
  const vol = Math.max(0.02, Math.min(1, settings.soundVolume)) * 0.15
  switch (key) {
    case 'button-click':
      playSynthTone(460, 0.055, 'sine', vol * 0.5, 460)
      break
    case 'yarn-select':
      playSynthTone(392, 0.075, 'triangle', vol * 0.55, 440)
      break
    case 'yarn-pull':
      // Soft velvety pull swish without sharp screech
      playSynthTone(210, 0.085, 'sine', vol * 0.45, 290)
      break
    case 'yarn-collect':
      // Warm felt-basket thump + clean wooden marimba pop
      playSynthTone(185, 0.075, 'sine', vol * 0.72, 130, 0)
      playSynthTone(523.25, 0.12, 'sine', vol * 0.85, 523.25, 0.015)
      playSynthTone(783.99, 0.14, 'triangle', vol * 0.35, 783.99, 0.045)
      break
    case 'tray-complete':
      playSynthTone(523.25, 0.13, 'sine', vol * 0.75, 523.25, 0)
      playSynthTone(659.25, 0.13, 'sine', vol * 0.75, 659.25, 0.065)
      playSynthTone(783.99, 0.18, 'sine', vol * 0.85, 783.99, 0.13)
      break
    case 'blocked-strand':
      playSynthTone(175, 0.11, 'triangle', vol * 0.7, 130)
      break
    case 'coin-collect':
      playSynthTone(987.77, 0.09, 'sine', vol * 0.55, 987.77, 0)
      playSynthTone(1318.51, 0.12, 'sine', vol * 0.55, 1318.51, 0.045)
      break
    case 'powerup-activate':
      playSynthTone(440, 0.09, 'sine', vol * 0.65, 587.33, 0)
      playSynthTone(659.25, 0.13, 'sine', vol * 0.65, 880, 0.055)
      break
    case 'level-complete':
      playSynthTone(523.25, 0.15, 'sine', vol * 0.8, 523.25, 0)
      playSynthTone(659.25, 0.15, 'sine', vol * 0.8, 659.25, 0.085)
      playSynthTone(783.99, 0.17, 'sine', vol * 0.8, 783.99, 0.17)
      playSynthTone(1046.5, 0.32, 'sine', vol * 0.9, 1046.5, 0.255)
      break
    default:
      break
  }
}

function canUseAudio() {
  return typeof window !== 'undefined' && typeof Audio !== 'undefined'
}

function createAudio(key: AudioKey, loop = false) {
  if (!canUseAudio()) return null
  const element = new Audio(AUDIO_ASSETS[key])
  element.preload = 'auto'
  element.loop = loop
  element.addEventListener('error', () => { failedAssets.add(key) }, { once: true })
  return element
}

function initialize() {
  if (initialized || !canUseAudio()) return
  initialized = true
  for (const key of Object.keys(AUDIO_ASSETS) as AudioKey[]) {
    if (key === 'background-music') {
      music = createAudio(key, true)
      if (music) music.volume = 0
      continue
    }
    effectPools.set(key, Array.from({ length: EFFECT_POOL_SIZE }, () => createAudio(key)).filter((audio): audio is HTMLAudioElement => audio !== null))
    effectCursor.set(key, 0)
  }
}

function fadeMusic(target: number, duration = 260, pauseWhenDone = false) {
  if (!music || !canUseAudio()) return
  if (fadeRequest !== null) window.cancelAnimationFrame(fadeRequest)
  const startVolume = music.volume
  const startedAt = performance.now()
  const step = (now: number) => {
    if (!music) return
    const progress = Math.min(1, (now - startedAt) / Math.max(1, duration))
    music.volume = Math.max(0, Math.min(1, startVolume + (target - startVolume) * progress))
    if (progress < 1) {
      fadeRequest = window.requestAnimationFrame(step)
    } else {
      fadeRequest = null
      if (pauseWhenDone && target === 0) music.pause()
    }
  }
  fadeRequest = window.requestAnimationFrame(step)
}

function startMusic() {
  if (!settings.musicEnabled || !audioUnlocked || !music || failedAssets.has('background-music')) return
  if (music.paused) {
    music.volume = 0
    const played = music.play()
    if (played) played.catch(() => {})
  }
  fadeMusic(Math.max(0, Math.min(1, settings.musicVolume)), 420)
}

function stopMusic() {
  if (!music) return
  fadeMusic(0, 260, true)
}

function installButtonClicks() {
  if (typeof document === 'undefined') return
  document.addEventListener('click', event => {
    const target = event.target as Element | null
    const button = target?.closest?.('button') as HTMLButtonElement | null
    if (button && !button.disabled) playAudio('button-click')
  }, true)
}

export function installAudioUnlock() {
  initialize()
  if (!canUseAudio() || unlockInstalled) return
  unlockInstalled = true
  installButtonClicks()
  const unlock = () => {
    audioUnlocked = true
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
    startMusic()
  }
  window.addEventListener('pointerdown', unlock, { once: true, passive: true })
  window.addEventListener('keydown', unlock, { once: true })
}

export function syncAudioSettings(next: Partial<AudioSettings>) {
  if (typeof next.musicEnabled === 'boolean') settings.musicEnabled = next.musicEnabled
  if (typeof next.soundEnabled === 'boolean') settings.soundEnabled = next.soundEnabled
  if (typeof next.musicVolume === 'number') settings.musicVolume = Math.max(0, Math.min(1, next.musicVolume))
  if (typeof next.soundVolume === 'number') settings.soundVolume = Math.max(0, Math.min(1, next.soundVolume))
  initialize()
  for (const pool of effectPools.values()) {
    for (const element of pool) element.volume = settings.soundEnabled ? Math.max(0, Math.min(1, settings.soundVolume)) : 0
  }
  if (!settings.musicEnabled) stopMusic()
  else if (audioUnlocked) startMusic()
}

export function playAudio(key: AudioKey) {
  initialize()
  if (!settings.soundEnabled || settings.soundVolume <= 0) return
  if (failedAssets.has(key)) {
    playSynthSfx(key)
    return
  }
  const pool = effectPools.get(key)
  if (!pool?.length) {
    playSynthSfx(key)
    return
  }
  const index = (effectCursor.get(key) ?? 0) % pool.length
  effectCursor.set(key, index + 1)
  const element = pool[index]
  if (!element) {
    playSynthSfx(key)
    return
  }
  try {
    element.currentTime = 0
    element.volume = Math.max(0, Math.min(1, settings.soundVolume))
    const played = element.play()
    if (played) {
      played.catch(() => {
        if (failedAssets.has(key)) playSynthSfx(key)
      })
    }
  } catch {
    playSynthSfx(key)
  }
}

/** Warm the HTMLAudioElement cache without ever failing the game. */
export function preloadAudio() {
  initialize()
}
