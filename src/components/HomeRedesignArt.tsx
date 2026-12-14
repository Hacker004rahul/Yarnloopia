export function HomeSvgDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
      <defs>
        <g id="yr-vS" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1.8 1.5Q4 8 6 12.5Q8 8 10.2 1.5" stroke="#5a2c6e" strokeOpacity=".2" strokeWidth="4.6" />
          <path d="M1.8 1.5Q4 8 6 12.5Q8 8 10.2 1.5" stroke="#fff" strokeOpacity=".24" strokeWidth="3.6" />
          <path d="M1.5 1.5Q3.8 8 5.7 12.2Q7.8 8 9.9 1.5" stroke="#fff" strokeOpacity=".55" strokeWidth="1.1" />
          <path d="M1.8 1.5Q4 8 6 12.5Q8 8 10.2 1.5" stroke="#5a2c6e" strokeOpacity=".16" strokeWidth="3.4" strokeDasharray="1 2.2" strokeLinecap="butt" />
        </g>
        <pattern id="yr-stitch" width="12" height="14" patternUnits="userSpaceOnUse">
          <use href="#yr-vS" />
        </pattern>
        <pattern id="yr-stitchC" width="6.96" height="8.12" patternUnits="userSpaceOnUse">
          <use href="#yr-vS" transform="scale(.58)" />
        </pattern>
        <pattern id="yr-cable" width="24" height="28" patternUnits="userSpaceOnUse">
          <g fill="none" strokeLinecap="round">
            <path d="M18 29C18 18 6 10 6 -1" stroke="#5a2c6e" strokeOpacity=".25" strokeWidth="6.5" />
            <path d="M18 29C18 18 6 10 6 -1" stroke="#fff" strokeOpacity=".32" strokeWidth="5" />
            <path d="M18 29C18 18 6 10 6 -1" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3" />
            <path d="M6 29C6 18 18 10 18 -1" stroke="#5a2c6e" strokeOpacity=".32" strokeWidth="7.5" />
            <path d="M6 29C6 18 18 10 18 -1" stroke="#fff" strokeOpacity=".4" strokeWidth="5.5" />
            <path d="M6 29C6 18 18 10 18 -1" stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" />
          </g>
        </pattern>
        <radialGradient id="yr-gPink" cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#ffe0ea" />
          <stop offset=".55" stopColor="#f7a3c0" />
          <stop offset="1" stopColor="#d96b96" />
        </radialGradient>
        <radialGradient id="yr-gGreen" cx=".4" cy=".3" r=".9">
          <stop offset="0" stopColor="#dcf7d4" />
          <stop offset=".55" stopColor="#a0e1b6" />
          <stop offset="1" stopColor="#68b98c" />
        </radialGradient>
        <radialGradient id="yr-gBlue" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#e2f5ff" />
          <stop offset=".55" stopColor="#a5d9f6" />
          <stop offset="1" stopColor="#6aaedb" />
        </radialGradient>
        <radialGradient id="yr-gLav" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#f1e9ff" />
          <stop offset=".55" stopColor="#c9b6f5" />
          <stop offset="1" stopColor="#9a82dc" />
        </radialGradient>
        <radialGradient id="yr-gButter" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#fff8d6" />
          <stop offset=".55" stopColor="#ffe28e" />
          <stop offset="1" stopColor="#eeb84e" />
        </radialGradient>
        <radialGradient id="yr-gCoral" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#ffe6da" />
          <stop offset=".55" stopColor="#ffb392" />
          <stop offset="1" stopColor="#e57e5e" />
        </radialGradient>
        <radialGradient id="yr-gBob" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".6" stopColor="#fcf2e4" />
          <stop offset="1" stopColor="#decfb4" />
        </radialGradient>
        <linearGradient id="yr-gCreamH" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#e4d9c6" />
          <stop offset=".35" stopColor="#fbf6ea" />
          <stop offset=".55" stopColor="#fffdf7" />
          <stop offset=".85" stopColor="#eee3cf" />
          <stop offset="1" stopColor="#d2c5ac" />
        </linearGradient>
        <linearGradient id="yr-gShade" x1="0" x2="0" y1="0" y2="1">
          <stop offset=".45" stopColor="#5a2c6e" stopOpacity="0" />
          <stop offset="1" stopColor="#5a2c6e" stopOpacity=".3" />
        </linearGradient>
        <radialGradient id="yr-gBallShade" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" stopOpacity=".4" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#5a2c6e" stopOpacity=".35" />
        </radialGradient>
        <radialGradient id="yr-gHoop" cx=".5" cy=".4" r=".6">
          <stop offset=".7" stopColor="#5a2c6e" stopOpacity="0" />
          <stop offset="1" stopColor="#5a2c6e" stopOpacity=".28" />
        </radialGradient>
        <filter id="yr-fuzz" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.8" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation=".45" />
        </filter>
        <filter id="yr-pom" x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="yr-fuzzS" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="yr-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <clipPath id="yr-cb">
          <circle r="50" />
        </clipPath>
        <g id="yr-ballLines">
          <g clipPath="url(#yr-cb)" fill="none" strokeLinecap="round">
            <path d="M-55 -10C-20 -32 20 -32 55 -10M-55 12C-20 -10 20 -10 55 12M-55 34C-20 12 20 12 55 34M-42 -38C-12 -15 10 15 42 38M-38 42C-10 20 12 -20 38 -42" stroke="#5a2c6e" strokeOpacity=".15" strokeWidth="8" />
            <path d="M-55 -13C-20 -35 20 -35 55 -13M-55 9C-20 -13 20 -13 55 9M-55 31C-20 9 20 9 55 31M-42 -41C-12 -18 10 12 42 35M-38 39C-10 17 12 -23 38 -45" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeDasharray="3 3" />
          </g>
          <circle r="50" fill="url(#yr-gBallShade)" />
        </g>
        <g id="yr-flw">
          <circle cx="0" cy="-7" r="5.2" fill="currentColor" />
          <circle cx="6.7" cy="-2.2" r="5.2" fill="currentColor" />
          <circle cx="4.1" cy="5.7" r="5.2" fill="currentColor" />
          <circle cx="-4.1" cy="5.7" r="5.2" fill="currentColor" />
          <circle cx="-6.7" cy="-2.2" r="5.2" fill="currentColor" />
          <circle r="4" fill="#ffe28e" />
          <circle cx="-1" cy="-1" r="1.4" fill="#fff" opacity=".8" />
        </g>
        <path id="yr-spark" d="M0 -11C1 -3 3 -1 11 0C3 1 1 3 0 11C-1 3 -3 1 -11 0C-3 -1 -1 -3 0 -11Z" />
        <path id="yr-capP" d="M40 138C40 44 280 44 280 138C280 160 240 170 160 170C80 170 40 160 40 138Z" />
        <path id="yr-stemP" d="M120 140C116 190 104 238 94 268C130 286 190 286 226 268C216 238 204 190 200 140Z" />
        <path id="yr-tStem" d="M238 196C238 226 236 250 232 266C248 274 268 274 280 266C274 250 270 226 270 196Z" />
        <path id="yr-tCap" d="M204 196C204 160 292 160 300 196C300 208 276 212 252 212C228 212 204 208 204 196Z" />
        <path id="yr-pStem" d="M64 214C64 236 62 250 58 262C68 266 80 266 86 262C80 250 78 236 78 214Z" />
        <path id="yr-pCap" d="M40 214C40 194 104 194 106 214C106 222 88 226 72 226C56 226 40 222 40 214Z" />
        <path id="yr-drum" d="M24 262L24 276C24 304 90 324 160 324C230 324 296 304 296 276L296 262Z" />
      </defs>
    </svg>
  )
}

export function SettingsGearSvg() {
  const gearPath = 'M32.6 16.1 L36.8 17.2 L36.8 22.8 L32.6 23.9 L31.7 26.2 L33.8 29.9 L29.9 33.8 L26.2 31.7 L23.9 32.6 L22.8 36.8 L17.2 36.8 L16.1 32.6 L13.8 31.7 L10.1 33.8 L6.2 29.9 L8.3 26.2 L7.4 23.9 L3.2 22.8 L3.2 17.2 L7.4 16.1 L8.3 13.8 L6.2 10.1 L10.1 6.2 L13.8 8.3 L16.1 7.4 L17.2 3.2 L22.8 3.2 L23.9 7.4 L26.2 8.3 L29.9 6.2 L33.8 10.1 L31.7 13.8Z M20 14.4a5.6 5.6 0 1 0 .01 0Z'
  return (
    <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
      <g filter="url(#yr-fuzzS)">
        <path d={gearPath} fill="#6a4fb0" opacity=".28" transform="translate(0 1.6)" fillRule="evenodd" />
        <path d={gearPath} fill="url(#yr-gLav)" fillRule="evenodd" />
        <path d={gearPath} fill="url(#yr-stitchC)" fillRule="evenodd" />
        <path d={gearPath} fill="url(#yr-gShade)" fillRule="evenodd" />
        <path d={gearPath} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1" strokeDasharray="1.5 2" fillRule="evenodd" />
      </g>
    </svg>
  )
}

export function BrandPlaqueLogo() {
  return (
    <div className="yr-brand-plaque">
      <svg role="img" aria-label="Yarnloopia" viewBox="0 0 262 46" width="250" height="44" style={{ overflow: 'visible' }}>
        <g filter="url(#yr-fuzzS)">
          <path d="M8 41L40 7" stroke="#ffe28e" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="41" cy="6" r="3.4" fill="#ffd36b" />
          <path d="M42 41L8 7" stroke="#8fdcb0" strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="7" cy="6" r="3.4" fill="#6fc79a" />
          <g transform="translate(25 24) scale(.36)">
            <circle r="50" fill="url(#yr-gPink)" />
            <use href="#yr-ballLines" />
          </g>
          <text x="52" y="32" fontFamily="Nunito, Fredoka, system-ui, sans-serif" fontWeight="900" fontSize="26" textLength="202" lengthAdjust="spacing" fill="#cdbfe6" transform="translate(0 1.8)">
            YARNLOOPIA
          </text>
          <text x="52" y="32" fontFamily="Nunito, Fredoka, system-ui, sans-serif" fontWeight="900" fontSize="26" textLength="202" lengthAdjust="spacing" stroke="#fff" strokeWidth="3" paintOrder="stroke">
            <tspan fill="#3f2d68">YARN</tspan>
            <tspan fill="#e0568c">LOOPIA</tspan>
          </text>
          <path d="M54 40C100 45 170 36 250 41C258 42 260 37 255 37" fill="none" stroke="#ffb392" strokeWidth="3" strokeLinecap="round" />
          <path d="M54 40C100 45 170 36 250 41C258 42 260 37 255 37" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" strokeDasharray="1.5 2.5" />
        </g>
      </svg>
    </div>
  )
}

export function PastelMushroomDiorama() {
  return (
    <div className="yr-diorama-wrap">
      {/* Embroidery hoop wrapped in pastel pink yarn */}
      <svg viewBox="0 0 300 300" className="yr-hoop-svg" aria-hidden="true">
        <circle cx="150" cy="150" r="118" fill="#fdf3ee" />
        <circle cx="150" cy="150" r="118" fill="url(#yr-gHoop)" />
        <g filter="url(#yr-fuzz)">
          <circle cx="150" cy="150" r="127" fill="none" stroke="#f6b2cb" strokeWidth="18" />
          <circle cx="150" cy="150" r="127" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="18" strokeDasharray="2.5 4.2" />
          <circle cx="150" cy="150" r="127" fill="none" stroke="#b5527c" strokeOpacity=".3" strokeWidth="18" strokeDasharray="1.6 5" strokeDashoffset="2" />
          <circle cx="150" cy="142" r="127" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeDasharray="130 270" strokeDashoffset="-20" />
        </g>
        <rect x="136" y="6" width="28" height="26" rx="7" fill="#e8e4f4" />
        <rect x="136" y="6" width="28" height="26" rx="7" fill="url(#yr-gCreamH)" />
        <circle cx="150" cy="19" r="5" fill="#cbbfe6" />
        <path d="M146 19h8" stroke="#8f7bcf" strokeWidth="2" strokeLinecap="round" />
      </svg>

      {/* Knitted pastel mushroom garden with coral yarn ball */}
      <svg role="img" aria-label="A knitted pastel mushroom garden with a coral yarn ball" viewBox="0 0 320 340" className="yr-garden-svg">
        <ellipse cx="160" cy="326" rx="130" ry="11" fill="#4b2f63" opacity=".3" filter="url(#yr-blur)" />
        <g filter="url(#yr-fuzz)">
          <use href="#yr-drum" fill="url(#yr-gCreamH)" />
          <use href="#yr-drum" fill="url(#yr-cable)" />
          <use href="#yr-drum" fill="url(#yr-gShade)" />
          <ellipse cx="160" cy="262" rx="136" ry="40" fill="#fbf4e6" />
          <ellipse cx="160" cy="262" rx="136" ry="40" fill="url(#yr-stitch)" />
          <ellipse cx="160" cy="263" rx="124" ry="34" fill="#e7dcc8" />
          <ellipse cx="160" cy="260" rx="116" ry="31" fill="url(#yr-gGreen)" />
          <ellipse cx="160" cy="260" rx="116" ry="31" fill="url(#yr-stitch)" />
          <ellipse cx="160" cy="260" rx="116" ry="31" fill="url(#yr-gShade)" />

          <g transform="translate(-6 -14)">
            <use href="#yr-pStem" fill="url(#yr-gCreamH)" />
            <use href="#yr-pStem" fill="url(#yr-stitchC)" />
            <use href="#yr-pCap" fill="url(#yr-gLav)" />
            <use href="#yr-pCap" fill="url(#yr-stitchC)" />
            <use href="#yr-pCap" fill="url(#yr-gShade)" />
          </g>

          <use href="#yr-stemP" fill="url(#yr-gCreamH)" />
          <use href="#yr-stemP" fill="url(#yr-stitchC)" />
          <use href="#yr-stemP" fill="url(#yr-gShade)" />
          <ellipse cx="160" cy="176" rx="54" ry="13" fill="#7a3b6e" opacity=".35" filter="url(#yr-blur)" />
          <use href="#yr-capP" fill="url(#yr-gPink)" />
          <use href="#yr-capP" fill="url(#yr-stitch)" />
          <use href="#yr-capP" fill="url(#yr-gShade)" />
          <path d="M46 142C62 170 250 170 274 142" fill="none" stroke="#f58fb2" strokeWidth="10" strokeLinecap="round" />
          <path d="M46 142C62 170 250 170 274 142" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="10" strokeDasharray="2.5 4" />
          <g>
            <circle cx="108" cy="92" r="15" fill="url(#yr-gBob)" />
            <circle cx="196" cy="74" r="12" fill="url(#yr-gBob)" />
            <circle cx="238" cy="112" r="11" fill="url(#yr-gBob)" />
            <circle cx="150" cy="118" r="9" fill="url(#yr-gBob)" />
            <circle cx="78" cy="128" r="8" fill="url(#yr-gBob)" />
            <circle cx="212" cy="138" r="8" fill="url(#yr-gBob)" />
          </g>
          <ellipse cx="112" cy="70" rx="52" ry="14" transform="rotate(-16 112 70)" fill="#fff" opacity=".42" filter="url(#yr-blur)" />

          <use href="#yr-tStem" fill="url(#yr-gCreamH)" />
          <use href="#yr-tStem" fill="url(#yr-stitchC)" />
          <use href="#yr-tStem" fill="url(#yr-gShade)" />
          <use href="#yr-tCap" fill="url(#yr-gBlue)" />
          <use href="#yr-tCap" fill="url(#yr-stitchC)" />
          <use href="#yr-tCap" fill="url(#yr-gShade)" />

          <path d="M118 300C150 324 204 320 240 302C256 294 268 298 270 308" fill="none" stroke="#e8805f" strokeWidth="8" strokeLinecap="round" />
          <path d="M118 300C150 324 204 320 240 302C256 294 268 298 270 308" fill="none" stroke="#ffd0bd" strokeWidth="6" strokeLinecap="round" strokeDasharray="2.5 3.5" />
          <g transform="translate(96 288) scale(.56)">
            <circle r="50" fill="url(#yr-gCoral)" />
            <use href="#yr-ballLines" />
          </g>

          <use href="#yr-flw" x="150" y="286" style={{ color: '#ff9db8' }} />
          <use href="#yr-flw" x="204" y="292" style={{ color: '#ffc08a' }} />
          <use href="#yr-flw" x="250" y="276" style={{ color: '#fff' }} />
        </g>
        <g filter="url(#yr-pom)">
          <circle cx="30" cy="172" r="13" fill="url(#yr-gLav)" />
          <circle cx="290" cy="172" r="13" fill="url(#yr-gButter)" />
        </g>
        <use href="#yr-spark" x="28" y="76" fill="#ffe28e" />
        <use href="#yr-spark" x="296" y="60" fill="#fff" />
        <use href="#yr-spark" x="270" y="30" fill="#ffd3e2" transform="scale(.7)" style={{ transformOrigin: '270px 30px' }} />
      </svg>
    </div>
  )
}

export function PastelSideBall({ side }: { side: 'left' | 'right' }) {
  return (
    <svg
      width="86"
      height="86"
      viewBox="-50 -50 100 100"
      className={`yr-side-ball yr-side-ball--${side}`}
      aria-hidden="true"
    >
      <circle r="50" fill={side === 'left' ? 'url(#yr-gLav)' : 'url(#yr-gButter)'} />
      <use href="#yr-ballLines" />
    </svg>
  )
}

export function PastelScreenTitle({ subtitle }: { subtitle: string }) {
  return (
    <div className="yr-screen-header">
      <div className="yr-screen-plaque" aria-label="Yarnloopia">
        <i aria-hidden="true" />
        <span>
          YARN<b>LOOPIA</b>
        </span>
      </div>
      <div className="yr-screen-sub">{subtitle}</div>
    </div>
  )
}
