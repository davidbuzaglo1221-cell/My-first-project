import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion'
import type { ReactNode } from 'react'
import { Entrance, FONTS, Flash, GOLD, IVORY, Line, Phone, SH, SW, Screen, Studio, Tap, lerp } from './Ad'

/** "לילה אחד שמשנה הכל": night scrolling in bed -> he opens the app -> 06:00 the beat drops -> the day the app builds -> the city. */
export const AD2_FRAMES = 885

/** A real photo, full bleed, with a slow camera move and a grade (cold night / warm morning). */
function Photo({ src, f, dur, from = 1.06, to = 1.16, x = 0, grade = 'none', pos = '50% 50%' }: { src: string; f: number; dur: number; from?: number; to?: number; x?: number; grade?: 'night' | 'warm' | 'none' | 'dusk'; pos?: string }) {
  const s = lerp(f, [0, dur], [from, to], Easing.inOut(Easing.quad))
  const filter = grade === 'night' ? 'saturate(0.6) brightness(1.35) contrast(1.12) hue-rotate(-12deg)' : grade === 'warm' ? 'saturate(1.05) brightness(0.92) contrast(1.05) sepia(0.12)' : grade === 'dusk' ? 'saturate(0.9) brightness(0.85) contrast(1.08)' : 'none'
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${s}) translateX(${lerp(f, [0, dur], [0, x])}px)`, filter }} />
      {grade === 'night' && <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(30,50,110,.35), rgba(20,30,70,.1) 40%, rgba(4,6,12,.55))', mixBlendMode: 'multiply' }} />}
      {grade === 'warm' && <AbsoluteFill style={{ background: 'radial-gradient(70% 60% at 70% 30%, rgba(255,190,120,.22), transparent 70%)', mixBlendMode: 'screen' }} />}
      <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 50%, transparent 50%, rgba(0,0,0,.75))' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 70%, rgba(0,0,0,.6) 100%)' }} />
    </AbsoluteFill>
  )
}

/** The clock in the corner, typed in like a phone status line; it can run fast to show the night passing. */
function Clock({ f, times, size = 64, top = 300 }: { f: number; times: [number, string][]; size?: number; top?: number }) {
  const cur = [...times].reverse().find(([at]) => f >= at)
  if (!cur) return null
  const typed = cur[1].slice(0, Math.max(1, Math.floor((f - cur[0]) / 2) + 1))
  return <div style={{ position: 'absolute', top, right: 70, direction: 'ltr', fontFamily: 'Heebo', fontWeight: 700, fontSize: size, letterSpacing: 2, color: 'rgba(241,235,223,.92)', textShadow: '0 2px 18px rgba(0,0,0,.8)', fontVariantNumeric: 'tabular-nums' }}>{typed}</div>
}

/** A phone notification bubble sliding down (generic, no real app name). */
function Notice({ f, at, text, y = 470 }: { f: number; at: number; text: string; y?: number }) {
  const { fps } = useVideoConfig()
  if (f < at) return null
  const sp = spring({ frame: f - at, fps, config: { damping: 16, stiffness: 200 } })
  const out = lerp(f, [at + 40, at + 52], [1, 0])
  return (
    <div style={{ position: 'absolute', top: y, left: 70, right: 70, height: 120, borderRadius: 34, background: 'rgba(40,40,44,.72)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,.12)', display: 'flex', alignItems: 'center', gap: 22, padding: '0 30px', direction: 'rtl', opacity: sp * out, transform: `translateY(${(1 - sp) * -60}px)` }}>
      <div style={{ width: 64, height: 64, borderRadius: 16, background: 'linear-gradient(135deg,#3a3a42,#1c1c22)' }} />
      <div style={{ fontFamily: 'Heebo', fontWeight: 400, fontSize: 36, color: 'rgba(255,255,255,.9)' }}>{text}</div>
    </div>
  )
}

function Shot({ from, dur, children, fade = 6 }: { from: number; dur: number; children: (f: number) => ReactNode; fade?: number }) {
  return (
    <Sequence from={from} durationInFrames={dur}>
      <Fade dur={dur} fade={fade}>{children}</Fade>
    </Sequence>
  )
}
function Fade({ children, dur, fade }: { children: (f: number) => ReactNode; dur: number; fade: number }) {
  const f = useCurrentFrame()
  const o = fade ? Math.min(lerp(f, [0, fade], [0, 1]), 1) : 1
  return <AbsoluteFill style={{ opacity: o }}>{children(f)}</AbsoluteFill>
}

export function Ad2() {
  const g = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <style>{FONTS}</style>
      {/* NIGHT 1 — the bed, the glow, one more video */}
      <Shot from={0} dur={96} fade={0}>
        {(f) => (
          <AbsoluteFill>
            <Photo src="story/bed.jpg" f={f} dur={96} from={1.12} to={1.3} x={-40} grade="night" pos="35% 50%" />
            <Clock f={f} times={[[4, '23:47']]} />
            <Notice f={f} at={22} text="עוד 12 התראות" />
            <Notice f={f} at={62} text="ראית את זה?" y={600} />
            <Line text="עוד סרטון. ועוד אחד." at={30} y={1380} size={96} />
          </AbsoluteFill>
        )}
      </Shot>
      {/* NIGHT 2 — the night runs away */}
      <Shot from={96} dur={84} fade={8}>
        {(f) => (
          <AbsoluteFill>
            <Photo src="story/bed.jpg" f={f} dur={84} from={1.9} to={2.25} x={-30} grade="night" pos="58% 42%" />
            <Clock f={f} times={[[0, '00:30'], [14, '01:12'], [28, '01:58'], [42, '02:41']]} size={120} top={330} />
            <Line text="ככה עוד לילה נגמר." at={40} y={1380} size={96} />
          </AbsoluteFill>
        )}
      </Shot>
      {/* THE MOMENT — he opens the app */}
      <Shot from={180} dur={92} fade={10}>
        {(f) => (
          <Studio light={lerp(f, [0, 90], [0.2, 1])}>
            <Phone ry={lerp(f, [0, 90], [18, -4])} rx={4} s={lerp(f, [0, 90], [0.78, 0.86])} y={170} glare={f / 90}>
              <Entrance f={f + 60} tapAt={78} />
              <Tap f={f} at={78} x={SW / 2} y={SH - 108} />
            </Phone>
            <Line text="או שמחר מתחיל אחרת." at={10} y={230} size={96} />
          </Studio>
        )}
      </Shot>
      {/* MORNING — 06:00, the beat drops */}
      <Shot from={272} dur={73} fade={0}>
        {(f) => (
          <AbsoluteFill>
            <Photo src="story/calm.jpg" f={f} dur={73} from={1.15} to={1.05} grade="warm" pos="40% 50%" />
            <div style={{ position: 'absolute', top: 360, width: '100%', textAlign: 'center', direction: 'ltr', fontFamily: 'Heebo', fontWeight: 700, fontSize: 230, color: IVORY, textShadow: '0 8px 40px rgba(0,0,0,.6)', transform: `scale(${lerp(f, [0, 10], [1.25, 1])})`, fontVariantNumeric: 'tabular-nums' }}>06:00</div>
            <Line text="שקט. ואז עבודה." at={12} y={1380} size={96} />
          </AbsoluteFill>
        )}
      </Shot>
      {/* the day the app builds: breathe, a chapter in the gym, today, the map, the streak */}
      <Shot from={345} dur={73} fade={0}>
        {(f) => (
          <Studio light={1}>
            <Phone ry={lerp(f, [0, 73], [-14, 8])} s={0.84} y={170} glare={f / 73}><Screen name="breathe" /></Phone>
            <Line text="שתי דקות. ראש שקט." at={4} y={230} size={96} />
          </Studio>
        )}
      </Shot>
      <Shot from={418} dur={73} fade={0}>
        {(f) => (
          <AbsoluteFill>
            <Photo src="wall/g5.webp" f={f} dur={73} from={1.1} to={1.2} grade="dusk" />
            <Phone ry={lerp(f, [0, 73], [12, -10])} s={0.62} x={lerp(f, [0, 73], [140, 100])} y={300}><Screen name="player" /></Phone>
            <Line text="פרק באוזניות. באימון." at={4} y={230} size={96} />
          </AbsoluteFill>
        )}
      </Shot>
      <Shot from={491} dur={73} fade={0}>
        {(f) => (
          <Studio>
            <Phone rx={8} ry={lerp(f, [0, 73], [10, -8])} s={0.84} y={170}><Screen name="today" y={lerp(f, [0, 70], [200, 1500], Easing.inOut(Easing.cubic))} /></Phone>
            <Line text="המשימות נסגרות." at={4} y={230} size={96} />
          </Studio>
        )}
      </Shot>
      <Shot from={564} dur={73} fade={0}>
        {(f) => (
          <Studio light={0.9}>
            <Phone rx={lerp(f, [0, 73], [20, 6])} s={0.86} y={180}><Screen name="journey" y={lerp(f, [0, 72], [7400, 1200], Easing.inOut(Easing.quad))} /></Phone>
            <Line text="שלב אחרי שלב." at={4} y={230} size={96} />
          </Studio>
        )}
      </Shot>
      <Shot from={637} dur={56} fade={0}>
        {(f) => (
          <Studio light={1.2}>
            <Phone s={lerp(f, [0, 56], [0.84, 0.98])} y={lerp(f, [0, 56], [180, 250])}><Screen name="streak" /></Phone>
            <Line text="ולא עוצר." at={4} y={230} size={110} />
          </Studio>
        )}
      </Shot>
      {/* THE CITY — quiet again, he looks ahead */}
      <Shot from={693} dur={100} fade={12}>
        {(f) => (
          <AbsoluteFill>
            <Photo src="story/rooftop.jpg" f={f} dur={100} from={1.05} to={1.18} grade="dusk" pos="50% 40%" />
            <Line text="זה לא קסם." at={14} y={1300} size={104} />
            <Line text="זה כל יום." at={46} y={1430} size={104} gold="יום" />
          </AbsoluteFill>
        )}
      </Shot>
      {/* END — the app, the line, landing on the second drop */}
      <Shot from={793} dur={92} fade={10}>
        {(f) => {
          const sp = spring({ frame: f, fps: 30, config: { damping: 12, mass: 0.7, stiffness: 150 } })
          return (
            <Studio light={0.8}>
              <Img src={staticFile('icon-512.png')} style={{ position: 'absolute', left: '50%', top: 560, width: 280, height: 280, marginLeft: -140, borderRadius: 64, transform: `scale(${0.7 + sp * 0.3})`, opacity: Math.min(1, sp * 1.4), boxShadow: '0 40px 90px rgba(0,0,0,.8), 0 0 80px rgba(201,161,92,.22)' }} />
              <div style={{ position: 'absolute', top: 900, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Frank', fontWeight: 900, fontSize: 150, color: IVORY, opacity: lerp(f, [6, 18], [0, 1]) }}>המסע שלי</div>
              <div style={{ position: 'absolute', top: 1110, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Heebo', fontWeight: 400, fontSize: 50, color: 'rgba(241,235,223,.8)', opacity: lerp(f, [20, 32], [0, 1]) }}>51 ספרים. תוכנית יומית. הכל בקול.</div>
              <div style={{ position: 'absolute', top: 1250, left: '50%', width: 520, marginLeft: -260, height: 110, borderRadius: 70, background: 'linear-gradient(180deg,#f4eee2,#ddd2bd)', display: 'grid', placeItems: 'center', fontFamily: 'Heebo', fontWeight: 700, fontSize: 50, color: '#14120e', direction: 'rtl', opacity: lerp(f, [58, 64], [0, 1]), transform: `scale(${lerp(f, [58, 68], [0.8, 1])})` }}>מתחילים היום</div>
              <AbsoluteFill style={{ background: '#000', opacity: lerp(f, [80, 92], [0, 1]) }} />
            </Studio>
          )
        }}
      </Shot>
      <Flash at={[272, 852]} />
      <Audio src={staticFile('music2.wav')} />
    </AbsoluteFill>
  )
}
