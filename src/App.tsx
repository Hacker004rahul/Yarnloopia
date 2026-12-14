import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, CircleHelp, Crown, Gift, Heart, Home, LayoutGrid, Lightbulb, LockKeyhole, Minus, Music2, Play, Plus, RotateCcw, Settings, ShoppingBag, Sparkles, Star, Volume2, WandSparkles, Scissors, Hammer, Undo2, Wind, AlertTriangle } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { boosterCosts, TEMPORARY_STRAND_CAPACITY, toolCosts, useGameStore, type GraphicsQuality, type Screen, type ToolId } from './store'
import { GAME_CONFIG, getAdditionalSlotPrice } from './game/config'
import { levels } from './game/levels'
import { installAudioUnlock, playAudio, preloadAudio, syncAudioSettings } from './game/audio'
import { getSpecialEffect } from './game/specialYarn'
import type { YarnStrandDefinition } from './game/strandData'
import { Badge, Basket, Button, CoinIcon, CurrencyPill, IconButton, KnittedBroomArt, KnittedGiftArt, KnittedHammerArt, KnittedScissorsArt, Modal, Panel, Slot, TangledKittenArt, ToolButton, WoolFlowerArt, WoundWoolBall, YarnBall } from './ui/components'
const YarnSculpture = lazy(() => import('./game/YarnSculpture'))
const HomeYarnArt = lazy(() => import('./components/HomeYarnArt'))
const TemporaryYarnPools = lazy(() => import('./game/TemporaryYarnPools'))

const yarns = ['#f27a99', '#79c995', '#ffb54d', '#64c8dc', '#9b88d7']
const objectiveColors = [
  { color: '#ef7899', label: 'Pink' }, { color: '#53c1d1', label: 'Blue' },
  { color: '#72bd6b', label: 'Green' }, { color: '#ed913f', label: 'Orange' },
  { color: '#f4dfb7', label: 'Cream' }, { color: '#e75d67', label: 'Berry' },
  { color: '#9b88d7', label: 'Lavender' }, { color: '#f0c64f', label: 'Sunshine' },
  { color: '#e83d9d', label: 'Pink' }, { color: '#27b4dd', label: 'Blue' },
  { color: '#75c931', label: 'Green' }, { color: '#e68123', label: 'Orange' },
  { color: '#fff1d0', label: 'Cream' }, { color: '#c62837', label: 'Berry' },
]

function Logo({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? 'brand-small' : ''}`} aria-label="Yarnloopia">
    <div className="brand-mark"><span className="thread thread-a"/><span className="thread thread-b"/><span className="thread thread-c"/><Heart className="brand-heart" fill="currentColor"/></div>
    <div><div className="brand-word">YARN<span>LOOPIA</span></div>{!compact && <div className="tagline">UNRAVEL. COLLECT. CONQUER.</div>}</div>
  </div>
}

function CoinChangeToast() {
  const coins = useGameStore(state => state.coins)
  const previous = useRef(coins)
  const [change, setChange] = useState<{ amount: number; key: number } | null>(null)
  useEffect(() => {
    const amount = coins - previous.current
    previous.current = coins
    if (!amount) return
    const key = Date.now()
    setChange({ amount, key })
    const timer = window.setTimeout(() => setChange(current => current?.key === key ? null : current), 1400)
    return () => window.clearTimeout(timer)
  }, [coins])
  if (!change) return null
  return <div className={`coin-change ${change.amount > 0 ? 'coin-change-plus' : 'coin-change-minus'}`} role="status">
    {change.amount > 0 ? '+' : ''}{change.amount} <CoinIcon size={14}/>
  </div>
}

function VictoryConfetti() {
  const particlesEnabled = useGameStore(s => s.particlesEnabled)
  const win = useGameStore(s => s.collectionStatus === 'won')
  const pieces = useMemo(() => Array.from({ length: 30 }, (_, index) => ({
    left: (index * 37 + 11) % 100,
    delay: (index % 10) * 0.06,
    duration: 1.7 + (index % 5) * 0.18,
    rotate: (index * 53) % 360,
    drift: ((index * 17) % 60) - 30,
    color: yarns[index % yarns.length],
  })), [])
  if (!particlesEnabled || !win) return null
  return <div className="yf-confetti" aria-hidden="true">
    {pieces.map((piece, index) => <i key={index} style={{
      '--confetti-left': `${piece.left}%`, '--confetti-delay': `${piece.delay}s`, '--confetti-duration': `${piece.duration}s`,
      '--confetti-rotate': `${piece.rotate}deg`, '--confetti-drift': `${piece.drift}px`, '--confetti-color': piece.color,
    } as CSSProperties}/>)}
  </div>
}

function CoinRewardFlight({ active, amount, onArrive }: { active: boolean; amount: number; onArrive?: () => void }) {
  const particlesEnabled = useGameStore(state => state.particlesEnabled)
  const [flight, setFlight] = useState<{ key: number; fromX: number; fromY: number; toX: number; toY: number; count: number } | null>(null)
  const triggered = useRef(active)
  const onArriveRef = useRef(onArrive)
  onArriveRef.current = onArrive

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!active || !particlesEnabled || reduced) {
      triggered.current = active
      return
    }
    if (triggered.current || amount <= 0) return
    triggered.current = true
    // Wait for modal spring-in to settle before sampling earned badge coordinates.
    const launchTimer = window.setTimeout(() => {
      const source = document.querySelector<HTMLElement>('.yf-result-earned')
      const target = document.querySelector<HTMLElement>('.yf-coin-icon')
      if (!source || !target) return
      const sourceRect = source.getBoundingClientRect()
      const targetRect = target.getBoundingClientRect()
      setFlight({
        key: Date.now(),
        fromX: sourceRect.left + sourceRect.width / 2,
        fromY: sourceRect.top + sourceRect.height / 2,
        toX: targetRect.left + targetRect.width / 2,
        toY: targetRect.top + targetRect.height / 2,
        count: Math.min(12, Math.max(7, Math.ceil(amount / 25))),
      })
    }, 270)
    return () => window.clearTimeout(launchTimer)
  }, [active, amount, particlesEnabled])

  useEffect(() => {
    if (!flight) return
    const arriveTimer = window.setTimeout(() => onArriveRef.current?.(), 980)
    const clearTimer = window.setTimeout(() => setFlight(null), 2100)
    return () => {
      window.clearTimeout(arriveTimer)
      window.clearTimeout(clearTimer)
    }
  }, [flight])

  if (!flight) return null
  const deltaX = flight.toX - flight.fromX
  const deltaY = flight.toY - flight.fromY
  return <div key={flight.key} className="yf-coin-flight" aria-hidden="true">
    {Array.from({ length: flight.count }, (_, index) => {
      const arc = 72 + index % 4 * 13
      return <span key={index} className="yf-coin-token" style={{
        left: flight.fromX + (index % 4 - 1.5) * 7,
        top: flight.fromY + (Math.floor(index / 4) - 1) * 5,
        '--coin-flight-x': `${deltaX}px`,
        '--coin-flight-y': `${deltaY}px`,
        '--coin-flight-mid-x': `${deltaX * 0.48}px`,
        '--coin-flight-mid-y': `${deltaY * 0.48 - arc}px`,
        '--coin-flight-delay': `${index * 0.055}s`,
      } as CSSProperties}><CoinIcon size={24}/></span>
    })}
    <span className="yf-coin-arrival" style={{ left: flight.toX, top: flight.toY }}/>
  </div>
}

function AudioBridge() {
  const musicEnabled = useGameStore(s => s.musicEnabled)
  const soundEnabled = useGameStore(s => s.soundEnabled)
  const musicVolume = useGameStore(s => s.musicVolume)
  const soundVolume = useGameStore(s => s.soundVolume)
  const coins = useGameStore(s => s.coins)
  const collectionFeedbackKey = useGameStore(s => s.collectionFeedbackKey)
  const completedBoxCount = useGameStore(s => s.completedBoxIds.length)
  const errorFeedbackKey = useGameStore(s => s.errorFeedbackKey)
  const collectionStatus = useGameStore(s => s.collectionStatus)
  const toolAnimating = useGameStore(s => s.toolAnimating)
  const previous = useRef({ coins, collectionKey: 0, completedBoxes: completedBoxCount, errorKey: 0, status: collectionStatus, tool: toolAnimating })

  useEffect(() => { installAudioUnlock(); preloadAudio() }, [])
  useEffect(() => {
    syncAudioSettings({ musicEnabled, soundEnabled, musicVolume, soundVolume })
  }, [musicEnabled, soundEnabled, musicVolume, soundVolume])
  useEffect(() => {
    const last = previous.current
    if (coins > last.coins) playAudio('coin-collect')
    last.coins = coins
  }, [coins])
  useEffect(() => {
    const last = previous.current
    if (collectionFeedbackKey > last.collectionKey) playAudio('yarn-collect')
    last.collectionKey = collectionFeedbackKey
  }, [collectionFeedbackKey])
  useEffect(() => {
    const last = previous.current
    if (completedBoxCount > last.completedBoxes) playAudio('tray-complete')
    last.completedBoxes = completedBoxCount
  }, [completedBoxCount])
  useEffect(() => {
    const last = previous.current
    if (errorFeedbackKey > last.errorKey) playAudio('blocked-strand')
    last.errorKey = errorFeedbackKey
  }, [errorFeedbackKey])
  useEffect(() => {
    const last = previous.current
    if (collectionStatus === 'won' && last.status !== 'won') playAudio('level-complete')
    last.status = collectionStatus
  }, [collectionStatus])
  useEffect(() => {
    const last = previous.current
    if (toolAnimating && !last.tool) playAudio('powerup-activate')
    last.tool = toolAnimating
  }, [toolAnimating])
  return null
}

function MobileDock({ active, go, dailyReady }: { active: Screen; go: (s: Screen) => void; dailyReady: boolean }) {
  const items: Array<{ screen: Screen; label: string; icon: ReactNode; badge?: boolean }> = [
    { screen: 'shop', label: 'Shop', icon: <ShoppingBag size={21}/> },
    { screen: 'menu', label: 'Home', icon: <Home size={22}/> },
    { screen: 'levels', label: 'Levels', icon: <LayoutGrid size={21}/> },
    { screen: 'daily', label: 'Daily', icon: <Gift size={21}/>, badge: dailyReady },
  ]
  return (
    <nav className="yf-dock" aria-label="Main navigation">
      {items.map(item => (
        <button
          key={item.screen}
          type="button"
          className={`yf-dock-tab ${active === item.screen ? 'is-active' : ''}`}
          onClick={() => go(item.screen)}
          aria-current={active === item.screen ? 'page' : undefined}
        >
          <span className="yf-dock-icon">
            {item.icon}
            {item.badge && <i className="home-nav-badge" aria-label="Reward ready"/>}
          </span>
          <strong>{item.label}</strong>
        </button>
      ))}
    </nav>
  )
}

function MobileTopBar({
  left,
  center,
  onAddCoins,
}: {
  left: ReactNode
  center: ReactNode
  onAddCoins: () => void
}) {
  const coins = useGameStore(s => s.coins)
  return (
    <header className="yf-mobile-topbar">
      <div className="yf-mobile-left">{left}</div>
      <div className="yf-mobile-center">{center}</div>
      <div className="yf-dark-coin-pill">
        <span className="yf-coin-icon"><CoinIcon size={24}/></span>
        <strong key={coins} className="coin-amount">{coins.toLocaleString()}</strong>
        <button type="button" className="yf-coin-add" onClick={onAddCoins} aria-label="Add coins">
          <Plus size={13}/>
        </button>
      </div>
    </header>
  )
}

function Menu({ go }: { go: (s: Screen) => void }) {
  const level = useGameStore(s => s.level)
  const levelStars = useGameStore(s => s.levelStars)
  const unlockedLevels = useGameStore(s => s.unlockedLevels)
  const toolInventory = useGameStore(s => s.toolInventory)
  const lastDailyClaim = useGameStore(s => s.lastDailyClaim)
  const totalStars = Object.values(levelStars).reduce((sum, value) => sum + value, 0)
  const totalTools = toolInventory.hammer + toolInventory.scissors + toolInventory.broom
  const currentDefinition = levels[level - 1] ?? levels[0]
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const dailyReady = lastDailyClaim !== today

  // Vertical stack of 4 upcoming levels rising from the PLAY button (Yarn Fever home stack style)
  const stackStart = Math.min(levels.length - 3, Math.max(1, level))
  const stackLevels = [stackStart + 3, stackStart + 2, stackStart + 1, stackStart]
    .filter(n => n >= 1 && n <= levels.length)

  return <main className="home-screen yf-mobile-shell">
    <MobileTopBar
      left={
        <button type="button" className="yf-gear-btn" onClick={() => go('settings')} aria-label="Settings">
          <Settings size={19}/>
        </button>
      }
      center={
        <div className="yf-star-pill" aria-label={`${totalStars} of ${levels.length * 3} stars`}>
          <span className="yf-star-badge"><Star size={14} fill="currentColor"/></span>
          <strong>{totalStars}<small>/{levels.length * 3}</small></strong>
        </div>
      }
      onAddCoins={() => go('shop')}
    />

    <div className="yf-side-rails">
      <button type="button" className={`yf-side-badge yf-side-daily ${dailyReady ? 'is-ready' : ''}`} onClick={() => go('daily')}>
        <Gift size={18}/>
        <span>{dailyReady ? 'READY!' : 'DAILY'}</span>
      </button>
      <div className="yf-home-logo">
        <Logo compact/>
      </div>
      <button type="button" className="yf-side-badge yf-side-tools" onClick={() => go('shop')}>
        <WandSparkles size={18}/>
        <span>×{totalTools}</span>
      </button>
    </div>

    <section className="home-hero yf-home-stage">
      <div className="home-art yf-home-diorama">
        <span className="yf-wool-hoop" aria-hidden="true">
          <i className="yf-hoop-flower yf-hoop-flower--left"><WoolFlowerArt color="#FFB738" size={26}/></i>
          <i className="yf-hoop-flower yf-hoop-flower--right"><WoolFlowerArt color="#FF7A94" size={26}/></i>
        </span>
        <span className="home-art-halo"/>
        <Suspense fallback={<div className="home-art-fallback"><YarnBall color={yarns[0]} size="lg"/><YarnBall color={yarns[1]} size="md"/><YarnBall color={yarns[2]} size="sm"/></div>}>
          <HomeYarnArt/>
        </Suspense>
        <span className="yf-wool-plinth" aria-hidden="true"/>
        <Sparkles className="home-spark home-spark-a"/>
        <Sparkles className="home-spark home-spark-b"/>
      </div>

      <span className="yf-corner-yarn yf-corner-yarn--left" aria-hidden="true">
        <WoundWoolBall light="#F1E9FF" mid="#C9B6F5" dark="#9A82DC" size={88} />
      </span>
      <span className="yf-corner-yarn yf-corner-yarn--right" aria-hidden="true">
        <WoundWoolBall light="#FFF8D6" mid="#FFE28E" dark="#EEB84E" size={88} flip />
      </span>

      <div className="yf-level-stack" aria-label="Upcoming level stack">
        {stackLevels.map((num, idx) => {
          const isCurrent = num === level
          const isBoss = num % 4 === 0
          const isUnlocked = unlockedLevels.includes(num)
          return (
            <button
              key={num}
              type="button"
              className={`yf-stack-tile ${isCurrent ? 'is-current' : ''} ${isBoss ? 'is-boss' : ''} ${!isUnlocked ? 'is-locked' : ''}`}
              style={{ '--stack-depth': idx } as CSSProperties}
              onClick={() => isCurrent ? go('game') : go('levels')}
              aria-label={`Level ${num}${isBoss ? ', Hard stage' : ''}`}
            >
              <strong>{num}</strong>
              {isBoss && <span className="yf-stack-boss"><Crown size={11} fill="currentColor"/></span>}
            </button>
          )
        })}
      </div>
    </section>

    <button type="button" className="yf-juicy-play home-play" onClick={() => go('game')}>
      <span className="home-play-icon"><Play size={22} fill="currentColor"/></span>
      <span>
        <strong>{level > 1 ? 'PLAY' : 'PLAY'}</strong>
        <small>LEVEL {String(level).padStart(2, '0')} · {currentDefinition.title.toUpperCase()}</small>
      </span>
      <ChevronRight size={22}/>
    </button>

    <MobileDock active="menu" go={go} dailyReady={dailyReady}/>
  </main>
}

function LevelSelect({ onBack, go }: { onBack: () => void; go: (s: Screen) => void }) {
  const level = useGameStore(s => s.level)
  const unlockedLevels = useGameStore(s => s.unlockedLevels)
  const completedLevels = useGameStore(s => s.completedLevels)
  const levelStars = useGameStore(s => s.levelStars)
  const setLevel = useGameStore(s => s.setLevel)
  const lastDailyClaim = useGameStore(s => s.lastDailyClaim)
  const [selected, setSelected] = useState(level)
  const selectedDefinition = levels[selected - 1] ?? levels[0]
  const selectedUnlocked = unlockedLevels.includes(selected)
  const selectedCompleted = completedLevels.includes(selected)
  const selectedStars = levelStars[selected] ?? 0
  const totalStars = Object.values(levelStars).reduce((sum, value) => sum + value, 0)
  const progress = Math.round((completedLevels.length / levels.length) * 100)
  const previewColors = Array.from(new Set(selectedDefinition.layers.map(layer => layer.color))).slice(0, 3)
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const dailyReady = lastDailyClaim !== today

  const play = () => {
    if (!selectedUnlocked) return
    setLevel(selected)
  }

  return <main className="levels-screen yf-mobile-shell">
    <MobileTopBar
      left={
        <button type="button" className="yf-gear-btn yf-back-circle" onClick={onBack} aria-label="Back to home">
          <ArrowLeft size={19}/>
        </button>
      }
      center={<div className="yf-ribbon-title"><span>YARN TRAIL</span></div>}
      onAddCoins={() => go('shop')}
    />

    <section className="yf-trail-progress">
      <div className="yf-trail-progress-row">
        <span><Sparkles size={13}/> CHAPTER MAP · {completedLevels.length}/{levels.length}</span>
        <strong><Star size={13} fill="currentColor"/> {totalStars}/{levels.length * 3}</strong>
      </div>
      <div className="yf-trail-bar"><span style={{ width: `${Math.max(4, progress)}%` }}/></div>
    </section>

    <section className="yf-trail-scroll" aria-label="All levels">
      <div className="yf-trail-list">
        {levels.map((definition, idx) => {
          const id = definition.id
          const unlocked = unlockedLevels.includes(id)
          const completed = completedLevels.includes(id)
          const isCurrent = id === level
          const isBoss = id % 4 === 0
          const stars = levelStars[id] ?? 0
          const colors = Array.from(new Set(definition.layers.map(layer => layer.color))).slice(0, 3)
          const laneOffset = Math.sin(idx * 0.92) * 52
          return (
            <div key={id} className="yf-trail-step" style={{ '--lane-x': `${laneOffset}px` } as CSSProperties}>
              {idx < levels.length - 1 && <span className={`yf-trail-connector ${completed ? 'is-lit' : ''}`} aria-hidden="true"/>}
              <button
                type="button"
                className={`yf-trail-node ${completed ? 'is-complete' : ''} ${isCurrent ? 'is-current' : ''} ${isBoss ? 'is-boss' : ''} ${selected === id ? 'is-selected' : ''} ${!unlocked ? 'is-locked' : ''}`}
                onClick={() => unlocked && setSelected(id)}
                disabled={!unlocked}
                aria-pressed={selected === id}
                aria-label={`Level ${id}${unlocked ? '' : ', locked'}`}
              >
                {isCurrent && <span className="yf-node-ping">NEXT</span>}
                {isBoss && <span className="yf-node-crown"><Crown size={11} fill="currentColor"/></span>}
                <strong className="yf-node-num">{String(id).padStart(2, '0')}</strong>
                {!unlocked ? (
                  <span className="yf-node-lock"><LockKeyhole size={12}/></span>
                ) : (
                  <span className="yf-node-swatches" aria-hidden="true">
                    {colors.map((c, i) => <i key={`${c}-${i}`} style={{ background: c }}/>)}
                  </span>
                )}
              </button>
              <div className="yf-trail-caption">
                <span className="yf-trail-name">{definition.title}</span>
                <span className="yf-trail-stars">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Star key={i} size={11} fill={i < stars ? 'currentColor' : 'none'} className={i < stars ? 'lit' : ''}/>
                  ))}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>

    <aside className="yf-trail-drawer">
      <div className="yf-drawer-swatch" aria-hidden="true">
        {previewColors.map((c, i) => <i key={`${c}-${i}`} style={{ background: c }}/>)}
      </div>
      <div className="yf-drawer-meta">
        <span>LVL {String(selected).padStart(2, '0')} · {selectedDefinition.difficulty.toUpperCase()} · +{selectedDefinition.reward.coins} COINS</span>
        <strong>{selectedDefinition.title}</strong>
        <small>{selectedCompleted ? `${selectedStars}/3 ★ Completed` : selectedUnlocked ? `${selectedDefinition.layers.length} knitted layers` : 'Complete earlier levels to unlock'}</small>
      </div>
      <button type="button" className="yf-drawer-play" onClick={play} disabled={!selectedUnlocked}>
        <Play size={18} fill="currentColor"/>
        <span>{selectedCompleted ? 'REPLAY' : 'PLAY'}</span>
      </button>
    </aside>

    <MobileDock active="levels" go={go} dailyReady={dailyReady}/>
  </main>
}

type ShopItemProps = {
  icon: ReactNode
  title: string
  description: string
  accent: string
  ribbon?: string
  price?: number
  priceLabel?: string
  meta?: string
  owned?: number
  disabled?: boolean
  buttonLabel: string
  note?: string
  flash?: boolean
  wide?: boolean
  onClick: () => void
}

function ShopItem({ icon, title, description, accent, ribbon, price, priceLabel, meta, owned, disabled, buttonLabel, note, flash, wide, onClick }: ShopItemProps) {
  return <article className={`shop-item yf-shop-card shop-${accent} ${wide ? 'yf-shop-card--wide' : ''} ${flash ? 'shop-item-flash' : ''}`}>
    {ribbon && <span className="yf-card-ribbon">{ribbon}</span>}
    <div className="shop-item-top">
      <span className="shop-item-icon">{icon}</span>
      {owned !== undefined && <span className="shop-owned">×{owned}</span>}
    </div>
    <h3 className="yf-shop-title-pill">{title}</h3>
    <p>{description}</p>
    {meta && <span className="shop-item-meta">{meta}</span>}
    <button type="button" className="yf-shop-buy-btn" onClick={onClick} disabled={disabled}>
      {price !== undefined ? <><CoinIcon size={16}/><span>{price.toLocaleString()} · {buttonLabel}</span></> : <span>{priceLabel ? `${priceLabel} · ` : ''}{buttonLabel}</span>}
    </button>
    {note && <span className="shop-item-note">{note}</span>}
  </article>
}

type ShopTab = 'coins' | 'boosters' | 'powerups' | 'slots'

function Shop({ onBack, go }: { onBack: () => void; go: (s: Screen) => void }) {
  const coins = useGameStore(s => s.coins)
  const level = useGameStore(s => s.level)
  const lastDailyClaim = useGameStore(s => s.lastDailyClaim)
  const toolInventory = useGameStore(s => s.toolInventory)
  const buyTool = useGameStore(s => s.buyTool)
  const claimDailyReward = useGameStore(s => s.claimDailyReward)
  const addTemporarySlot = useGameStore(s => s.addTemporarySlot)
  const slots = useGameStore(s => s.temporarySlots)
  const slotPurchaseCount = useGameStore(s => s.slotPurchaseCount)
  const [tab, setTab] = useState<ShopTab>('powerups')
  const [feedback, setFeedback] = useState<{ key: number; message: string; tone: 'success' | 'error'; id?: string } | null>(null)
  const nextSlotPrice = getAdditionalSlotPrice(slotPurchaseCount)
  const slotsAtMax = slots.length >= GAME_CONFIG.maxTemporarySlots
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const dailyClaimed = lastDailyClaim === today

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 2800)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const purchase = (id: string, action: () => boolean, successMessage: string) => {
    const ok = action()
    if (ok) {
      setFeedback({ key: Date.now(), message: successMessage, tone: 'success', id })
      playAudio('coin-collect')
    } else {
      setFeedback({ key: Date.now(), message: useGameStore.getState().collectionError ?? 'That purchase is not available right now.', tone: 'error', id })
    }
  }

  const buyToolItem = (tool: ToolId, name: string) => purchase(tool, () => buyTool(tool), `${name} added to your tool bag.`)
  const inLevel = (message: string) => setFeedback({ key: Date.now(), message, tone: 'success' })
  const tabs: Array<{ id: ShopTab; label: string; icon: ReactNode }> = [
    { id: 'powerups', label: 'Tools', icon: <Hammer size={14}/> },
    { id: 'slots', label: 'Slots', icon: <Plus size={14}/> },
    { id: 'boosters', label: 'Boosters', icon: <WandSparkles size={14}/> },
    { id: 'coins', label: 'Coins', icon: <CoinIcon size={15}/> },
  ]

  return <main className="shop-screen yf-mobile-shell">
    <MobileTopBar
      left={
        <button type="button" className="yf-gear-btn yf-back-circle" onClick={onBack} aria-label="Back">
          <ArrowLeft size={19}/>
        </button>
      }
      center={<div className="yf-ribbon-title yf-ribbon-pink yf-shop-plaque"><YarnBall color="#e8485a" size="sm"/><span>YARN <em>SHOP</em></span></div>}
      onAddCoins={() => setTab('coins')}
    />

    <div className="yf-shop-awning" aria-hidden="true"/>

    <section className="yf-shop-featured">
      <div className="yf-featured-icon"><KnittedGiftArt/></div>
      <div className="yf-featured-copy">
        <span className="yf-featured-tag">DAILY FREEBIE</span>
        <strong>+100 Yarn Coins</strong>
        <small>{dailyClaimed ? 'Collected today · Reset tomorrow' : 'Claim your free daily coin bundle'}</small>
      </div>
      <button
        type="button"
        className="yf-featured-btn"
        disabled={dailyClaimed}
        onClick={() => purchase('daily', claimDailyReward, 'Daily gift claimed. +100 coins!')}
      >
        {dailyClaimed ? '✓ CLAIMED' : 'CLAIM'}
      </button>
    </section>

    <nav className="shop-tabs yf-shop-tabs" aria-label="Shop categories">
      {tabs.map(item => <button key={item.id} type="button" className={`shop-tab ${tab === item.id ? 'is-active' : ''}`} onClick={() => setTab(item.id)}>
        <span className="shop-tab-icon">{item.icon}</span><span>{item.label}</span>
      </button>)}
    </nav>

    <section className="yf-shop-scroll">
      {tab === 'powerups' && <div className="yf-shop-grid">
        {(['hammer', 'scissors', 'broom'] as ToolId[]).map(tool => {
          const details = tool === 'hammer'
            ? { name: 'Yarn Hammer', description: 'Loosen a blocked strand to open a fresh route.', icon: <KnittedHammerArt/>, ribbon: 'POPULAR', wide: false }
            : tool === 'scissors'
              ? { name: 'Magic Scissors', description: 'Snip a locked thread cleanly to free what sits beneath.', icon: <KnittedScissorsArt/>, ribbon: 'BEST', wide: false }
              : { name: 'Sweep Broom', description: 'Return a waiting coil from slots back cleanly.', icon: <KnittedBroomArt/>, ribbon: undefined, wide: true }
          const cost = toolCosts[tool]
          return <ShopItem
            key={tool} icon={details.icon} title={details.name} description={details.description}
            accent={tool === 'hammer' ? 'peach' : tool === 'scissors' ? 'lavender' : 'mint'}
            ribbon={details.ribbon}
            wide={details.wide}
            price={cost} owned={toolInventory[tool]}
            disabled={coins < cost} buttonLabel={coins < cost ? 'NEED COINS' : 'BUY'}
            flash={feedback?.id === tool} onClick={() => buyToolItem(tool, details.name)}
          />
        })}
      </div>}

      {tab === 'slots' && <div className="yf-shop-grid">
        <ShopItem
          icon={<Plus/>} title="Extra Waiting Hole" description="Add one permanent temporary holding hole for overflow yarn coils." accent="blue"
          ribbon="PERMANENT" price={nextSlotPrice} meta={`${slots.length} / ${GAME_CONFIG.maxTemporarySlots} holes active`}
          disabled={slotsAtMax || coins < nextSlotPrice} buttonLabel={slotsAtMax ? 'MAXED' : coins < nextSlotPrice ? 'NEED COINS' : 'UNLOCK'}
          flash={feedback?.id === 'slot'} onClick={() => purchase('slot', addTemporarySlot, 'A new waiting slot was added.')}
        />
        <ShopItem
          icon={<Sparkles/>} title="Slot Strategy" description="Park tricky outer strands safely while digging down to inner colours." accent="lavender"
          priceLabel="GUIDE" buttonLabel="LEVELS" onClick={() => go('levels')}
        />
      </div>}

      {tab === 'boosters' && <div className="yf-shop-grid">
        <ShopItem
          icon={<WandSparkles/>} title="Magic Box" description="Send waiting coils straight into their matching basket." accent="lavender"
          ribbon="IN-LEVEL" price={boosterCosts.magicBox} buttonLabel="PLAY" onClick={() => go('game')}
        />
        <ShopItem
          icon={<ShoppingBag/>} title="Extra Box" description="Split a stubborn colour into a bonus target basket." accent="peach"
          price={boosterCosts.extraBox} buttonLabel="PLAY" onClick={() => go('game')}
        />
        <ShopItem
          icon={<Undo2/>} title="Undo Stitch" description="Rewind your last move cleanly anytime during a puzzle." accent="blue"
          priceLabel="FREE" buttonLabel="IN GAME" onClick={() => inLevel('Undo is always ready inside every level.')}
        />
        <ShopItem
          icon={<Lightbulb/>} title="Glow Hint" description="Highlight an accessible strand when searching for a path." accent="yellow"
          priceLabel="FREE" buttonLabel="IN GAME" onClick={() => inLevel('Hints are free inside every level.')}
        />
      </div>}

      {tab === 'coins' && <div className="yf-shop-grid">
        <ShopItem
          icon={<Star/>} title="Level Clear Rewards" description="Finish levels cleanly to earn coin payouts & unlock stages." accent="lavender"
          ribbon="EARN" priceLabel={`LVL ${level}`} buttonLabel="PLAY NOW" onClick={() => go('game')}
        />
        <ShopItem
          icon={<Sparkles/>} title="3-Star Mastery" description="Clear levels with zero mistakes for bonus coin chests." accent="peach"
          priceLabel="BONUS" buttonLabel="TRAIL" onClick={() => go('levels')}
        />
      </div>}
    </section>

    <div className="yf-bag-strip" aria-label="Current inventory">
      <span><Hammer size={13}/> <strong>{toolInventory.hammer}</strong></span>
      <span><Scissors size={13}/> <strong>{toolInventory.scissors}</strong></span>
      <span><Wind size={13}/> <strong>{toolInventory.broom}</strong></span>
      <span><Plus size={13}/> <strong>{slots.length}/{GAME_CONFIG.maxTemporarySlots}</strong></span>
    </div>

    {feedback && <div key={feedback.key} className={`shop-feedback ${feedback.tone}`} role="status"><span>{feedback.tone === 'success' ? <Check size={16}/> : <AlertTriangle size={16}/>}</span>{feedback.message}</div>}
    <MobileDock active="shop" go={go} dailyReady={!dailyClaimed}/>
  </main>
}

function BasketBox({ id, color, box, index }: { id: string; color: string; box: { target: number; strandIds: string[]; status: string; bonus?: boolean }; index: number }) {
  const sortToBox = useGameStore(state => state.sortToBox)
  const selectedSlot = useGameStore(state => state.selectedTemporarySlot)
  const yarnStrands = useGameStore(state => state.yarnStrands)
  const previewStrandId = useGameStore(state => state.previewState?.sourceId)
  const dragTarget = useGameStore(state => state.dragTarget)
  const filled = box.strandIds.length
  const coilStrands = box.strandIds
    .map(strandId => yarnStrands.find(strand => strand.id === strandId))
    .filter((strand): strand is YarnStrandDefinition => Boolean(strand))
  const previewStrand = previewStrandId ? yarnStrands.find(strand => strand.id === previewStrandId) : undefined
  const isMatchingPreview = Boolean(previewStrand
    && (previewStrand.color === color || getSpecialEffect(previewStrand.specialYarn)?.wildColor)
    && filled < box.target)
  const isDropHovered = dragTarget?.destination.kind === 'box' && dragTarget.destination.boxId === id
  const dropState: 'none' | 'valid' | 'invalid' = isDropHovered ? (dragTarget.valid ? 'valid' : 'invalid') : 'none'
  const ready = selectedSlot !== null && box.status !== 'completed'

  return (
    <Basket
      id={id}
      color={color}
      target={box.target}
      filled={filled}
      coils={coilStrands}
      status={box.status}
      bonus={box.bonus}
      ready={ready}
      previewTarget={isMatchingPreview}
      dropState={dropState}
      index={index}
      onClick={() => sortToBox(id)}
    />
  )
}

function TemporarySlots() {
  const slots = useGameStore(state => state.temporarySlots)
  const pullDestinations = useGameStore(state => state.pullDestinations)
  const strands = useGameStore(state => state.yarnStrands)
  const states = useGameStore(state => state.strandStates)
  const selected = useGameStore(state => state.selectedTemporarySlot)
  const select = useGameStore(state => state.selectTemporarySlot)
  const addTemporarySlot = useGameStore(state => state.addTemporarySlot)
  const coins = useGameStore(state => state.coins)
  const slotPurchaseCount = useGameStore(state => state.slotPurchaseCount)
  const specialYarnStates = useGameStore(state => state.specialYarnStates)
  const dragTarget = useGameStore(state => state.dragTarget)
  const nextSlotPrice = getAdditionalSlotPrice(slotPurchaseCount)
  const totalUsed = slots.reduce((sum, s) => sum + s.length, 0)
  const totalCap = slots.length * TEMPORARY_STRAND_CAPACITY
  const freeSpaces = totalCap - totalUsed
  const rowNearlyFull = slots.length > 0 && freeSpaces <= 2

  return (
    <div className="ui-slots-bar">
      <div className={`ui-slots-row temp-slots-row ${rowNearlyFull ? 'ui-slots-row--warn' : ''}`} aria-label="Temporary yarn slots">
        {slots.map((slotIds, index) => {
          const slotStrands = slotIds.map(item => strands.find(strand => strand.id === item)).filter((strand): strand is YarnStrandDefinition => Boolean(strand))
          const incomingId = Object.entries(pullDestinations).find(([, destination]) => destination.kind === 'temporary' && destination.slotIndex === index)?.[0]
          const incomingStrand = incomingId ? strands.find(item => item.id === incomingId) : undefined
          const displayedStrand = slotStrands[slotStrands.length - 1] ?? incomingStrand
          const picked = slotStrands.some(strand => states[strand.id]?.collectionState === 'temporary')
          const isSticky = slotStrands.some(strand => specialYarnStates[strand.id] === 'sticky')
          const specialLabel = displayedStrand?.specialYarn ? displayedStrand.specialYarn[0].toUpperCase() : null
          const occupied = slotStrands.length
          const isDropHovered = dragTarget?.destination.kind === 'temporary' && dragTarget.destination.slotIndex === index
          const dropState: 'none' | 'valid' | 'invalid' = isDropHovered ? (dragTarget.valid ? 'valid' : 'invalid') : 'none'
          const slotNearlyFull = occupied >= TEMPORARY_STRAND_CAPACITY || (rowNearlyFull && occupied >= TEMPORARY_STRAND_CAPACITY - 1)
          const label = incomingStrand && !occupied
            ? `Slot ${index + 1}, receiving ${incomingStrand.color}`
            : `Slot ${index + 1}, ${occupied} of ${TEMPORARY_STRAND_CAPACITY} yarns waiting${slotStrands.length ? `, ${[...new Set(slotStrands.map(strand => strand.color))].join(', ')}` : ''}`
          return (
            <Slot
              key={index}
              index={index}
              occupied={occupied}
              capacity={TEMPORARY_STRAND_CAPACITY}
              selected={selected === index}
              reserved={Boolean(incomingStrand)}
              sticky={isSticky}
              picked={picked}
              nearlyFull={slotNearlyFull}
              specialLabel={specialLabel}
              dropState={dropState}
              label={label}
              onClick={() => occupied > 0 && !incomingStrand && select(index)}
            />
          )
        })}
        <button
          type="button"
          className="ui-slot-add"
          onClick={() => addTemporarySlot()}
          disabled={coins < nextSlotPrice || slots.length >= GAME_CONFIG.maxTemporarySlots}
          aria-label={`Add waiting slot, ${nextSlotPrice} coins`}
          title={`Add waiting slot · ${nextSlotPrice} coins`}
        >
          <span className="ui-slot-add-cap" aria-hidden="true"><Plus size={14}/></span>
        </button>
        <Suspense fallback={null}><TemporaryYarnPools/></Suspense>
      </div>
      {rowNearlyFull && (
        <div className="ui-slots-warn-text" role="status">
          <AlertTriangle size={11}/> {freeSpaces === 0 ? 'Slots full!' : `Only ${freeSpaces} slot space${freeSpaces === 1 ? '' : 's'} left`}
        </div>
      )}
    </div>
  )
}

type SlotTransferFlight = { key: number; color: string; path: string }

function WaitingYarnTransferFlight() {
  const transferKey = useGameStore(state => state.waitingYarnTransferKey)
  const transfers = useGameStore(state => state.waitingYarnTransfers)
  const strands = useGameStore(state => state.yarnStrands)
  const particlesEnabled = useGameStore(state => state.particlesEnabled)
  const observedKey = useRef(transferKey)
  const timers = useRef<number[]>([])
  const [flights, setFlights] = useState<SlotTransferFlight[]>([])

  useEffect(() => {
    const newTransfers = transfers.filter(transfer => transfer.key > observedKey.current)
    observedKey.current = transferKey
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!particlesEnabled || reduced) return
    const started: SlotTransferFlight[] = []
    for (const transfer of newTransfers) {
      const strand = strands.find(item => item.id === transfer.strandId)
      const source = document.querySelector<HTMLElement>(`[data-temporary-slot="${transfer.slotIndex}"]`)
      const box = document.querySelector<HTMLElement>(`[data-collection-box="${transfer.boxId}"]`)
      const target = box?.querySelector<HTMLElement>(`[data-spool-index="${transfer.spoolIndex}"]`)
      if (!strand || !source) {
        console.error('Unable to animate a waiting-yarn transfer because its strand or source slot is missing.')
        continue
      }
      if (!target) continue
      const sourceRect = source.getBoundingClientRect()
      const targetRect = target.getBoundingClientRect()
      const startX = sourceRect.left + sourceRect.width / 2
      const startY = sourceRect.top + sourceRect.height / 2
      const endX = targetRect.left + targetRect.width / 2
      const endY = targetRect.top + targetRect.height / 2
      const controlX = (startX + endX) / 2
      const controlY = Math.min(startY, endY) - Math.max(28, Math.abs(startX - endX) * 0.12)
      started.push({
        key: transfer.key,
        color: strand.color,
        path: `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`,
      })
    }
    if (!started.length) return
    setFlights(current => [...current, ...started])
    for (const flight of started) {
      timers.current.push(window.setTimeout(() => {
        setFlights(current => current.filter(item => item.key !== flight.key))
      }, 760))
    }
  }, [strands, transferKey, transfers])

  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  if (!flights.length) return null
  return (
    <svg className="yf-slot-transfer" viewBox={`0 0 ${window.innerWidth} ${window.innerHeight}`} aria-hidden="true">
      {flights.map(flight => (
        <g key={flight.key}>
          <path d={flight.path} fill="none" stroke={flight.color} strokeWidth="2" strokeDasharray="2 4" opacity="0.32" className="yf-slot-transfer-trail"/>
          <g>
            <circle r="8" fill={flight.color} stroke="#fffaf2" strokeWidth="1.5"/>
            <path d="M-5 0c0-5 8-5 8 0s-8 5-8 0m2-4c0 3 6 3 6 6" fill="none" stroke="#fffaf2" strokeWidth="1.1" strokeLinecap="round"/>
            <animateMotion dur="0.68s" path={flight.path} rotate="auto" fill="freeze"/>
          </g>
        </g>
      ))}
    </svg>
  )
}

function CollectionFeedback() {
  const message = useGameStore(state => state.collectionError)
  const key = useGameStore(state => state.collectionErrorKey)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!message) return
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), 1800)
    return () => window.clearTimeout(timer)
  }, [message, key])
  return visible && message ? <div className="yf-toast" role="status">{message}</div> : null
}

function AdPlayerModal({
  open,
  onComplete,
}: {
  open: boolean
  onComplete: () => void
}) {
  const [secondsLeft, setSecondsLeft] = useState(3)
  const completedRef = useRef(false)

  useEffect(() => {
    if (!open) {
      setSecondsLeft(3)
      completedRef.current = false
      return
    }
    setSecondsLeft(3)
    completedRef.current = false
    const timer = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [open])

  useEffect(() => {
    if (!open || secondsLeft > 0) return
    const autoDone = window.setTimeout(() => {
      if (completedRef.current) return
      completedRef.current = true
      onComplete()
    }, 350)
    return () => window.clearTimeout(autoDone)
  }, [open, secondsLeft, onComplete])

  if (!open) return null
  const pct = Math.min(100, Math.round(((3 - secondsLeft) / 3) * 100))

  return (
    <div className="ui-ad-backdrop" role="dialog" aria-modal="true" aria-label="Rewarded Ad">
      <div className="ui-ad-card">
        <div className="ui-ad-top">
          <span>SPONSORED AD</span>
          <span>{secondsLeft > 0 ? `Reward in ${secondsLeft}s` : 'Reward Ready!'}</span>
        </div>
        <div className="ui-ad-stage">
          <YarnBall color={yarns[2]} size="lg"/>
          <strong style={{ fontSize: 16 }}>YarnLoopia Craft Studio</strong>
          <small style={{ color: '#D8CBEF', fontSize: 12 }}>
            {secondsLeft > 0
              ? 'Watching short ad to unlock your rescue continue...'
              : 'Thanks for watching! Tap below to keep playing.'}
          </small>
        </div>
        <div className="ui-ad-bar" aria-hidden="true">
          <div className="ui-ad-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <Button
          variant="mint"
          fullWidth
          disabled={secondsLeft > 0}
          onClick={() => {
            if (completedRef.current) return
            completedRef.current = true
            onComplete()
          }}
        >
          {secondsLeft > 0 ? `PLAYING AD (${secondsLeft}s)` : 'CLAIM & CONTINUE'}
        </Button>
      </div>
    </div>
  )
}

function RescueModals({ onShop }: { onShop: () => void }) {
  const recoveryOpen = useGameStore(state => state.recoveryOpen)
  const recoveryKey = useGameStore(state => state.recoveryKey)
  const collectionStatus = useGameStore(state => state.collectionStatus)
  const coins = useGameStore(state => state.coins)
  const continueWithAd = useGameStore(state => state.continueWithAd)
  const rescueWithBox = useGameStore(state => state.rescueWithBox)
  const retryLevel = useGameStore(state => state.retryLevel)
  const [adPlaying, setAdPlaying] = useState(false)

  const isFailed = collectionStatus === 'failed'
  const isOpen = (recoveryOpen || isFailed) && collectionStatus !== 'won'
  const boxCost = boosterCosts.magicBox
  const affordableBox = coins >= boxCost

  if (!isOpen && !adPlaying) return null

  return (
    <>
      {isOpen && !adPlaying && (
        <div className="ui-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ui-rescue-title">
          <div key={`${recoveryKey}-${collectionStatus}`} className="ui-rescue-card">
            <TangledKittenArt/>
            <h2 id="ui-rescue-title" className="ui-rescue-title">
              {isFailed ? 'Out of Moves!' : 'Out of Space!'}
            </h2>
            <p className="ui-rescue-sub">
              {isFailed
                ? 'Too many tangled turns! Continue with an ad or add a rescue box.'
                : 'Your waiting holes are full! Continue with an ad or add a rescue box.'}
            </p>
            <div className="ui-rescue-stack">
              <button
                type="button"
                className="ui-candy-btn ui-candy-btn--mint"
                onClick={() => setAdPlaying(true)}
              >
                <Play size={19} fill="currentColor"/>
                <span>Continue</span>
                <span className="ui-candy-pill">Ad</span>
              </button>
              <button
                type="button"
                className={`ui-candy-btn ui-candy-btn--lavender ${!affordableBox ? 'is-insufficient' : ''}`}
                onClick={() => rescueWithBox()}
              >
                <Gift size={19}/>
                <span>Add Box</span>
                <span className="ui-candy-pill">
                  <CoinIcon size={15}/> {boxCost}
                </span>
              </button>
              <button
                type="button"
                className="ui-candy-btn ui-candy-btn--coral"
                onClick={retryLevel}
              >
                <RotateCcw size={18}/>
                <span>Retry</span>
              </button>
            </div>
            {!affordableBox && (
              <div className="ui-rescue-hint">
                <span>Need {boxCost - coins} more coins for Add Box</span>
                <Button size="sm" variant="honey" onClick={onShop}>SHOP</Button>
              </div>
            )}
          </div>
        </div>
      )}
      <AdPlayerModal
        open={adPlaying}
        onComplete={() => {
          setAdPlaying(false)
          continueWithAd()
        }}
      />
    </>
  )
}

function Game({ go }: { go: (s: Screen) => void }) {
  const level = useGameStore(s => s.level)
  const levelTitle = useGameStore(s => s.levelDefinition.title)
  const strands = useGameStore(s => s.yarnStrands)
  const collected = useGameStore(s => s.collectedStrands.length + s.temporarySlots.reduce((total, slot) => total + slot.length, 0))
  const moves = useGameStore(s => s.moves)
  const collectionStatus = useGameStore(s => s.collectionStatus)
  const lastRewardCoins = useGameStore(s => s.lastRewardCoins)
  const lastAchievementCoins = useGameStore(s => s.lastAchievementCoins)
  const levelStars = useGameStore(s => s.levelStars)
  const continueLevel = useGameStore(s => s.continueLevel)
  const collectionBoxes = useGameStore(s => s.collectionBoxes)
  const activeBoxIds = useGameStore(s => s.activeBoxIds)
  const queuedBoxIds = useGameStore(s => s.queuedBoxIds)
  const useBroom = useGameStore(s => s.useBroom)
  const coins = useGameStore(s => s.coins)
  const restartLevel = useGameStore(s => s.restartLevel)
  const toolInventory = useGameStore(s => s.toolInventory)
  const toolAnimating = useGameStore(s => s.toolAnimating)
  const hintState = useGameStore(s => s.hintState)
  const undoCount = useGameStore(s => s.undoStack.length)
  const undo = useGameStore(s => s.undo)
  const hint = useGameStore(s => s.hint)
  const triggerHammerPower = useGameStore(s => s.triggerHammerPower)
  const triggerScissorsPower = useGameStore(s => s.triggerScissorsPower)
  const [zoom, setZoom] = useState<number>(GAME_CONFIG.defaultCameraZoom)
  const [cameraResetKey, setCameraResetKey] = useState(0)

  const fireHammer = () => triggerHammerPower()
  const fireScissors = () => triggerScissorsPower()

  const boxEntries = activeBoxIds.flatMap(id => collectionBoxes[id] ? [[id, collectionBoxes[id]] as const] : [])
  const earnedStars = levelStars[level] ?? 1
  const totalWonCoins = lastRewardCoins + lastAchievementCoins
  const [walletPulse, setWalletPulse] = useState(false)
  const [winModalReady, setWinModalReady] = useState(false)
  const progressDeg = strands.length ? Math.round((collected / strands.length) * 360) : 0

  useEffect(() => {
    if (collectionStatus !== 'won') {
      setWinModalReady(false)
      return
    }
    if (moves === 0) {
      setWinModalReady(true)
      return
    }
    setWinModalReady(false)
    const timer = window.setTimeout(() => setWinModalReady(true), 950)
    return () => window.clearTimeout(timer)
  }, [collectionStatus, moves])

  useEffect(() => {
    if (!walletPulse) return
    const timer = window.setTimeout(() => setWalletPulse(false), 600)
    return () => window.clearTimeout(timer)
  }, [walletPulse])

  return (
    <main className={`ui-game-screen ${collectionStatus === 'won' && winModalReady ? 'ui-game-screen--won' : ''}`}>
      {/* A. Top HUD — navigation, woven baskets, and waiting holes */}
      <header className="ui-game-hud">
        <div className="ui-game-topbar">
          <div className="ui-game-nav">
            <IconButton variant="cream" shape="squircle" onClick={() => go('menu')} aria-label="Back to menu">
              <ArrowLeft size={20}/>
            </IconButton>
            <IconButton variant="honey" shape="circle" onClick={() => go('settings')} aria-label="Settings">
              <Settings size={20}/>
            </IconButton>
          </div>
          <div className="ui-game-level-heading">
            <span className="ui-game-level-row">
              {level % 4 === 0 && <Crown size={15} className="yf-hud-crown" aria-hidden="true"/>}
              <span>LEVEL {level}</span>
            </span>
            <small className="ui-game-level-title">{levelTitle}</small>
          </div>
          <CurrencyPill tone="studio" amount={coins} pulse={walletPulse} onAdd={() => go('shop')} addLabel="Add coins"/>
        </div>

        <div className="ui-baskets-row" aria-label="Collection boxes">
          {boxEntries.map(([id, box], index) => (
            <BasketBox key={id} id={id} color={box.color} box={box} index={index}/>
          ))}
          {queuedBoxIds.length > 0 && (
            <div className="ui-queued-baskets" title={`${queuedBoxIds.length} more baskets queued`}>
              +{queuedBoxIds.length}
            </div>
          )}
        </div>
        <TemporarySlots/>
      </header>

      {/* B. Centre — uncluttered 3D sculpture stage */}
      <section className="ui-game-stage" aria-label="Knitted object">
        <div className="yf-canvas-area">
          <Suspense fallback={
            <div className="yf-loading" role="status" aria-label="Loading knitted object">
              <span className="yf-loading-ring"><YarnBall color={yarns[0]} size="lg"/></span>
            </div>
          }>
            <YarnSculpture key={level} zoom={zoom} onZoomChange={setZoom} resetKey={cameraResetKey}/>
          </Suspense>
        </div>

        <Panel
          surface="cream"
          padding="none"
          className="ui-yarn-meter"
          role="progressbar"
          aria-label="Yarn collected"
          aria-valuemin={0}
          aria-valuemax={strands.length}
          aria-valuenow={collected}
          aria-valuetext={`${collected} of ${strands.length}`}
        >
          <span className="ui-yarn-ring" style={{ '--ring-deg': `${progressDeg}deg` } as CSSProperties}>
            <span className="ui-yarn-ring-inner"><YarnBall color={yarns[0]} size="sm"/></span>
          </span>
          <span className="ui-yarn-meter-count">{collected}<small>/{strands.length}</small></span>
        </Panel>

        <Panel surface="cream" padding="none" className="ui-zoom-bar" role="group" aria-label="Zoom controls">
          <button type="button" className="ui-zoom-hit" onClick={() => setZoom(v => Math.min(GAME_CONFIG.maxCameraZoom, v + 10))} aria-label="Zoom in">
            <Plus size={16}/>
          </button>
          <div className="ui-zoom-slider-wrap">
            <input type="range" min="0" max={GAME_CONFIG.maxCameraZoom} value={zoom} onChange={e => setZoom(Number(e.target.value))} aria-label="Zoom level" className="yf-zoom-slider"/>
          </div>
          <output className="ui-zoom-value">{zoom}%</output>
          <button type="button" className="ui-zoom-hit" onClick={() => setZoom(v => Math.max(0, v - 10))} aria-label="Zoom out">
            <Minus size={16}/>
          </button>
          <button type="button" className="ui-zoom-hit ui-zoom-hit--reset yf-camera-reset" onClick={() => { setZoom(GAME_CONFIG.defaultCameraZoom); setCameraResetKey(key => key + 1) }} aria-label="Reset camera" title="Reset camera">
            <RotateCcw size={15}/>
          </button>
        </Panel>

        {hintState.strandId && (
          <div className="yf-hint-chip" role="status">
            <Lightbulb size={13}/> Follow the glowing stitch <ChevronRight size={13}/>
          </div>
        )}
        {collectionStatus === 'won' && !winModalReady && (
          <div className="yf-hint-chip ui-unravelled-banner" role="status">
            <Sparkles size={14}/> All Unravelled!
          </div>
        )}
      </section>

      {/* C. Bottom — Craft Studio booster tray */}
      <footer className="ui-game-controls">
        <div className="ui-booster-tray" aria-label="Boosters">
          <ToolButton icon={<Undo2 size={22}/>} label="Undo" variant="sky" locked={undoCount < 1} onClick={() => undo()}/>
          <ToolButton icon={<Scissors size={23}/>} label="Magic Scissors" variant="coral" count={toolInventory.scissors} locked={toolInventory.scissors < 1} animating={toolAnimating === 'scissors'} onClick={fireScissors}/>
          <ToolButton icon={<Wind size={22}/>} label="Sweep Broom" variant="mint" count={toolInventory.broom} locked={toolInventory.broom < 1} animating={toolAnimating === 'broom'} onClick={() => useBroom()}/>
          <ToolButton icon={<Hammer size={23}/>} label="Yarn Hammer" variant="honey" count={toolInventory.hammer} locked={toolInventory.hammer < 1} animating={toolAnimating === 'hammer'} onClick={fireHammer}/>
          <ToolButton icon={<Lightbulb size={22}/>} label="Hint" variant="lavender" animating={Boolean(hintState.strandId)} onClick={() => hint()}/>
        </div>
      </footer>

      {/* Win Modal */}
      <Modal
        open={collectionStatus === 'won' && winModalReady}
        ribbonText="LEVEL CLEARED!"
        ribbonVariant="coral"
        ariaLabelledBy="ui-win-title"
      >
        <div className="ui-modal-stars" aria-label={`${earnedStars} of 3 stars`}>
          {Array.from({ length: 3 }, (_, idx) => (
            <Star
              key={idx}
              size={34}
              fill={idx < earnedStars ? 'currentColor' : 'none'}
              className={`ui-modal-star ${idx < earnedStars ? 'is-lit' : ''}`}
              style={{ '--star-delay': `${110 * idx + 90}ms` } as CSSProperties}
            />
          ))}
        </div>
        <h2 id="ui-win-title" className="ui-modal-heading">Level Complete!</h2>
        <div className="ui-modal-reward">
          <span className="ui-modal-reward-icon"><CoinIcon size={26}/></span>
          <div className="ui-modal-reward-meta">
            <span>COINS EARNED</span>
            <strong className="yf-result-earned">+{totalWonCoins}</strong>
          </div>
        </div>
        <div className="ui-modal-stats">
          <div className="ui-modal-stat">
            <span>Yarn Collected</span>
            <strong>{collected}<small>/{strands.length}</small></strong>
          </div>
          <div className="ui-modal-stat">
            <span>Moves Used</span>
            <strong>{moves}</strong>
          </div>
        </div>
        {lastAchievementCoins > 0 && (
          <Badge variant="honey"><Sparkles size={12}/> 3-Star Bonus +{lastAchievementCoins}</Badge>
        )}
        <div className="ui-modal-actions">
          <Button variant="mint" size="lg" fullWidth rightIcon={<ChevronRight size={20}/>} onClick={continueLevel}>
            CONTINUE
          </Button>
          <Button variant="cream" fullWidth onClick={restartLevel}>
            PLAY AGAIN
          </Button>
        </div>
      </Modal>

      <CoinRewardFlight active={collectionStatus === 'won' && winModalReady} amount={totalWonCoins} onArrive={() => setWalletPulse(true)}/>
      <WaitingYarnTransferFlight/>
      <RescueModals onShop={() => go('shop')}/>
      <CollectionFeedback/>
    </main>
  )
}

function Subpage({ screen, go, onBack }: { screen: Screen; go: (s: Screen) => void; onBack: () => void }) {
  const music = useGameStore(s => s.musicEnabled)
  const sound = useGameStore(s => s.soundEnabled)
  const musicVolume = useGameStore(s => s.musicVolume)
  const soundVolume = useGameStore(s => s.soundVolume)
  const particles = useGameStore(s => s.particlesEnabled)
  const graphicsQuality = useGameStore(s => s.graphicsQuality)
  const setMusic = useGameStore(s => s.setMusicEnabled)
  const setSound = useGameStore(s => s.setSoundEnabled)
  const setMusicVolume = useGameStore(s => s.setMusicVolume)
  const setSoundVolume = useGameStore(s => s.setSoundVolume)
  const setParticles = useGameStore(s => s.setParticlesEnabled)
  const setGraphicsQuality = useGameStore(s => s.setGraphicsQuality)
  const currentLevel = useGameStore(s => s.level)
  const unlockedLevels = useGameStore(s => s.unlockedLevels)
  const completedLevels = useGameStore(s => s.completedLevels)
  const levelStars = useGameStore(s => s.levelStars)
  const setLevel = useGameStore(s => s.setLevel)
  const levelCoins = useGameStore(s => s.coins)
  const claimDailyReward = useGameStore(s => s.claimDailyReward)
  const lastDailyClaim = useGameStore(s => s.lastDailyClaim)
  const addTemporarySlot = useGameStore(s => s.addTemporarySlot)
  const buyExtraBox = useGameStore(s => s.buyExtraBox)
  const buyTool = useGameStore(s => s.buyTool)
  const toolInventory = useGameStore(s => s.toolInventory)
  const slotsCount = useGameStore(s => s.temporarySlots.length)
  const slotPurchaseCount = useGameStore(s => s.slotPurchaseCount)
  const nextSlotPrice = getAdditionalSlotPrice(slotPurchaseCount)
  const allBoxes = useGameStore(s => s.collectionBoxes)
  const colorBoxes = [...new Map(Object.values(allBoxes)
    .filter(box => !box.bonus && box.target >= 2 && box.strandIds.length < box.target - 1)
    .map(box => [box.color, box] as const)).values()]
  const [helpOpen, setHelpOpen] = useState(false)
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
  const title = { settings: 'Settings', levels: 'Choose a level', shop: 'Yarn shop', daily: 'Daily Reward' }[screen as 'settings'|'levels'|'shop'|'daily'] || 'Settings'
  const showDock = screen === 'daily'
  return <main className="subpage yf-mobile-shell">
    <MobileTopBar
      left={<button type="button" className="yf-gear-btn yf-back-circle" onClick={onBack} aria-label="Back"><ArrowLeft size={19}/></button>}
      center={<div className="yf-ribbon-title yf-ribbon-cyan"><span>{title.toUpperCase()}</span></div>}
      onAddCoins={() => go(screen === 'shop' ? 'daily' : 'shop')}
    />
    <section className="sub-card yf-sub-card">
    {screen==='settings' && <div className="settings-list">
      <div className="setting-row"><span className="setting-icon"><Music2/></span><span><strong>Background music</strong><small>Cozy tunes while you play</small></span><button className={`toggle ${music?'on':''}`} onClick={()=>setMusic(!music)} aria-label="Toggle music"><i/></button></div>
      <div className="setting-slider-row"><span><strong>Music volume</strong><small>{Math.round(musicVolume*100)}%</small></span><input type="range" min="0" max="1" step="0.05" value={musicVolume} onChange={event=>setMusicVolume(Number(event.target.value))} disabled={!music} aria-label="Music volume"/></div>
      <div className="setting-row"><span className="setting-icon"><Volume2/></span><span><strong>Sound effects</strong><small>Little pops and plinks</small></span><button className={`toggle ${sound?'on':''}`} onClick={()=>setSound(!sound)} aria-label="Toggle sound effects"><i/></button></div>
      <div className="setting-slider-row"><span><strong>Sound volume</strong><small>{Math.round(soundVolume*100)}%</small></span><input type="range" min="0" max="1" step="0.05" value={soundVolume} onChange={event=>setSoundVolume(Number(event.target.value))} disabled={!sound} aria-label="Sound effects volume"/></div>
      <div className="setting-row"><span className="setting-icon"><Sparkles/></span><span><strong>Particle effects</strong><small>Wool fibres, sparkles and confetti</small></span><button className={`toggle ${particles?'on':''}`} onClick={()=>setParticles(!particles)} aria-label="Toggle particle effects"><i/></button></div>
      <div className="setting-row"><span className="setting-icon"><Settings/></span><span><strong>Graphics quality</strong><small>Lower this on older devices</small></span><div className="quality-options">{(['high','balanced','low'] as GraphicsQuality[]).map(quality=><button key={quality} className={graphicsQuality===quality?'selected':''} onClick={()=>setGraphicsQuality(quality)} aria-pressed={graphicsQuality===quality}>{quality[0].toUpperCase()}</button>)}</div></div>
      <div className="setting-row"><span className="setting-icon"><CircleHelp/></span><span><strong>How to play</strong><small>{helpOpen?'Tap a glowing stitch, collect it in a slot, then sort by colour.':'Learn the loops'}</small></span><button className="help-toggle" onClick={()=>setHelpOpen(v=>!v)} aria-label="Toggle how to play"><ChevronRight/></button></div>
    </div>}
    {screen==='levels' && <><div className="level-progress-note">{completedLevels.length} / {levels.length} COMPLETE <span>·</span> {unlockedLevels.length} UNLOCKED</div><div className="level-grid">{Array.from({length:levels.length},(_,i)=>{const number=i+1,unlocked=unlockedLevels.includes(number),completed=completedLevels.includes(number),stars=levelStars[number]??0;return <button key={number} disabled={!unlocked} className={`level-chip ${number===currentLevel?'selected':''} ${completed?'completed-level':''} ${!unlocked?'locked-level':''}`} onClick={()=>unlocked&&setLevel(number)} aria-label={`Level ${number}${completed?`, ${stars} stars`:' '}${unlocked?' unlocked':' locked'}`}>{!unlocked&&<LockKeyhole size={13}/>}<strong>{number}</strong><span>{completed?<span className="level-stars" aria-label={`${stars} stars`}>{'★'.repeat(stars)}{'☆'.repeat(3-stars)}</span>:unlocked?'PLAY':'LOCKED'}</span></button>})}</div><div className="level-wallet"><CoinIcon size={16}/> {levelCoins.toLocaleString()} coins</div></>}
    {screen==='shop' && <div className="shop-content"><div className="shop-bag"><YarnBall color={yarns[0]} size="lg"/><YarnBall color={yarns[2]} size="md"/><YarnBall color={yarns[3]} size="sm"/></div><p>Spend coins to make room for more yarn.</p><div className="shop-offers">
      <button disabled={lastDailyClaim===today} onClick={claimDailyReward}><span className="offer-icon mint"><Gift/></span><span><strong>Daily yarn gift</strong><small>{lastDailyClaim===today?'Already claimed today':'Earn 100 free coins today'}</small></span><b><CoinIcon size={14}/>{lastDailyClaim===today?'Claimed':'100'}</b></button>
      <button disabled={levelCoins<nextSlotPrice||slotsCount>=GAME_CONFIG.maxTemporarySlots} onClick={addTemporarySlot}><span className="offer-icon mint"><Plus/></span><span><strong>Extra waiting slot</strong><small>{slotsCount} slots · max {GAME_CONFIG.maxTemporarySlots}</small></span><b><CoinIcon size={14}/>{nextSlotPrice}</b></button>
      {colorBoxes.map(box=><button key={box.color} disabled={levelCoins<boosterCosts.extraBox} onClick={()=>buyExtraBox(box.color)}><span className="offer-icon peach"><ShoppingBag/></span><span><strong>Extra {objectiveColors.find(item=>item.color.toLowerCase()===box.color.toLowerCase())?.label??'Yarn'} Box</strong><small>Split into a smaller sort target</small></span><b><CoinIcon size={14}/>{boosterCosts.extraBox}</b></button>)}
      <button disabled={levelCoins<toolCosts.hammer} onClick={()=>buyTool('hammer')}><span className="offer-icon" style={{background:'#fff3e0',color:'#e07b00'}}><Hammer size={18}/></span><span><strong>Yarn Hammer ×1</strong><small>Break a blocked strand · {toolInventory.hammer} owned</small></span><b><CoinIcon size={14}/>{toolCosts.hammer}</b></button>
      <button disabled={levelCoins<toolCosts.scissors} onClick={()=>buyTool('scissors')}><span className="offer-icon" style={{background:'#fce4ec',color:'#c2185b'}}><Scissors size={18}/></span><span><strong>Magic Scissors ×1</strong><small>Cut a locked connection · {toolInventory.scissors} owned</small></span><b><CoinIcon size={14}/>{toolCosts.scissors}</b></button>
      <button disabled={levelCoins<toolCosts.broom} onClick={()=>buyTool('broom')}><span className="offer-icon" style={{background:'#e8f5e9',color:'#388e3c'}}><Wind size={18}/></span><span><strong>Broom ×1</strong><small>Return a waiting yarn · {toolInventory.broom} owned</small></span><b><CoinIcon size={14}/>{toolCosts.broom}</b></button>
    </div></div>}
    {screen==='daily' && <div className="daily-content"><div className="gift-box"><Gift size={62}/></div><h2>{lastDailyClaim===today?'Lovely! Come back tomorrow.':'A little gift for your yarn basket'}</h2><p>{lastDailyClaim===today?'Today\'s 100 coin reward has been collected.':'Collect 100 coins for today\'s puzzle.'}</p><button className="primary-button reward-claim" disabled={lastDailyClaim===today} onClick={claimDailyReward}>{lastDailyClaim===today?'CLAIMED TODAY':'CLAIM 100 COINS'} <CoinIcon size={18}/></button></div>}
    <button className="yf-juicy-play sub-cta" onClick={()=>screen==='levels'?setLevel(currentLevel):onBack()}>{screen==='settings'?'SAVE & BACK':screen==='levels'?`PLAY LEVEL ${currentLevel}`:'BACK HOME'} <ChevronRight size={20}/></button>
  </section>
  {showDock ? <MobileDock active="daily" go={go} dailyReady={lastDailyClaim !== today}/> : <div className="subpage-footer">YARNLOOPIA <span>·</span> UNRAVEL. COLLECT. CONQUER.</div>}
  </main>
}

export default function App() {
  const screen = useGameStore(s => s.screen)
  const setScreen = useGameStore(s => s.setScreen)
  const returnScreen = useRef<Screen>('menu')
  const navigate = (next: Screen) => {
    if (screen === 'menu' || screen === 'game') returnScreen.current = screen
    setScreen(next)
  }
  const back = () => setScreen(returnScreen.current)
  return <div className="app-shell"><div className="ambient ambient-one"/><div className="ambient ambient-two"/>{screen==='menu'?<Menu go={navigate}/>:screen==='game'?<Game go={navigate}/>:screen==='levels'?<LevelSelect go={navigate} onBack={back}/>:screen==='shop'?<Shop go={navigate} onBack={back}/>:<Subpage key={screen} screen={screen} go={navigate} onBack={back}/>}<VictoryConfetti/><AudioBridge/><CoinChangeToast/></div>
}
