import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion'
import type { CSSProperties, ReactNode } from 'react'

export const FONTS = `
@font-face { font-family: 'Frank'; src: url(${staticFile('fonts/frank-ruhl-libre-hebrew-900-normal.woff2')}) format('woff2'); font-weight: 900; }
@font-face { font-family: 'Heebo'; src: url(${staticFile('fonts/heebo-hebrew-700-normal.woff2')}) format('woff2'); font-weight: 700; }
@font-face { font-family: 'Heebo'; src: url(${staticFile('fonts/heebo-hebrew-400-normal.woff2')}) format('woff2'); font-weight: 400; }`
export const IVORY = '#f1ebdf'
export const GOLD = '#c9a15c'
export const SW = 720 // screen width inside the phone, px
const K = SW / 1170 // screenshot scale
export const SH = Math.round(2532 * K)
const ease = Easing.bezier(0.22, 1, 0.36, 1)
export const lerp = (f: number, a: number[], b: number[], e = ease) => interpolate(f, a, b, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e })

/** A real phone: titanium edge, black bezel, the island, a glass reflection that moves with the tilt. */
export function Phone({ children, ry = 0, rx = 0, rz = 0, x = 0, y = 0, s = 1, blur = 0, glare = 0 }: { children: ReactNode; ry?: number; rx?: number; rz?: number; x?: number; y?: number; s?: number; blur?: number; glare?: number }) {
  const W = SW + 40, H = SH + 40
  return (
    <div style={{ position: 'absolute', left: '50%', top: '50%', width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2, transformStyle: 'preserve-3d', transform: `translate3d(${x}px, ${y}px, 0) scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`, filter: blur ? `blur(${blur}px)` : undefined }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 118, background: 'linear-gradient(135deg, #5a5650, #1d1c1a 30%, #0c0c0b 60%, #4a4640)', boxShadow: '0 80px 140px -40px rgba(0,0,0,0.9), 0 0 0 2px rgba(255,255,255,0.06), 0 0 90px rgba(201,161,92,0.18)' }} />
      <div style={{ position: 'absolute', inset: 8, borderRadius: 110, background: '#050505' }} />
      <div style={{ position: 'absolute', left: 20, top: 20, width: SW, height: SH, borderRadius: 98, overflow: 'hidden', background: '#000' }}>
        {children}
        <div style={{ position: 'absolute', top: 22, left: '50%', width: 210, height: 62, marginLeft: -105, borderRadius: 40, background: '#000' }} />
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(${115 + glare * 40}deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${0.07 + glare * 0.05}) 45%, rgba(255,255,255,0) 60%)`, pointerEvents: 'none' }} />
      </div>
      <div style={{ position: 'absolute', right: -6, top: 330, width: 8, height: 150, borderRadius: 4, background: '#2b2926' }} />
      <div style={{ position: 'absolute', left: -6, top: 260, width: 8, height: 90, borderRadius: 4, background: '#2b2926' }} />
      <div style={{ position: 'absolute', left: -6, top: 380, width: 8, height: 90, borderRadius: 4, background: '#2b2926' }} />
    </div>
  )
}

/** A real screenshot inside the phone, scrolled to `y` (in screenshot pixels at phone scale). */
export const Screen = ({ name, y = 0 }: { name: string; y?: number }) => <Img src={staticFile(`screens/${name}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: SW, transform: `translateY(${-y}px)` }} />

/** The entrance as it lives in the app: five rows of dark pictures gliding, the name, the button. */
export function Entrance({ f, tapAt }: { f: number; tapAt?: number }) {
  const rows = [['d4', 'x5', 'c2', 'g5', 'd1', 'x8', 'y2', 'b3'], ['d6', 'x4', 'g1', 'y1', 'b1', 'd2', 'x10', 'c3'], ['x2', 'd7', 'c1', 'g4', 'x9', 'b2', 'r2', 'g3'], ['x8', 'y2', 'd1', 'x7', 'g2', 'c2', 'x5', 'r1'], ['b3', 'x11', 'd2', 'g5', 'y1', 'x4', 'd7', 'x6']]
  const th = SH / 5, tw = th * 0.7
  const pressed = tapAt != null && f >= tapAt ? lerp(f, [tapAt, tapAt + 8], [1, 0]) : 0
  return (
    <AbsoluteFill style={{ background: '#0b0a08' }}>
      {rows.map((r, i) => (
        <div key={i} style={{ position: 'absolute', top: i * th, left: 0, display: 'flex', gap: 3, transform: `translateX(${(i % 2 ? -1 : 1) * (f * 2.2) - 300 - i * 40}px)` }}>
          {[...r, ...r].map((k, j) => <Img key={j} src={staticFile(`wall/${k}.webp`)} style={{ width: tw, height: th, objectFit: 'cover' }} />)}
        </div>
      ))}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,4,3,.4) 0%, rgba(4,4,3,0) 15%, rgba(4,4,3,0) 50%, rgba(4,4,3,.35) 72%, rgba(4,4,3,.55) 100%)' }} />
      <div style={{ position: 'absolute', bottom: 190, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Frank', fontWeight: 900, fontSize: 120, color: IVORY, textShadow: '0 4px 30px rgba(0,0,0,.9)' }}>המסע שלי</div>
      <div style={{ position: 'absolute', bottom: 60, left: 50, right: 50, height: 96, borderRadius: 60, background: 'linear-gradient(180deg,#f4eee2,#ddd2bd)', display: 'grid', placeItems: 'center', fontFamily: 'Heebo', fontWeight: 700, fontSize: 40, color: '#14120e', transform: `scale(${1 - pressed * 0.05})` }}>כניסה</div>
    </AbsoluteFill>
  )
}

/** A finger tap: a soft ring that opens where the thumb lands. */
export function Tap({ f, at, x, y }: { f: number; at: number; x: number; y: number }) {
  if (f < at - 4 || f > at + 14) return null
  const p = lerp(f, [at - 4, at + 14], [0, 1])
  return <div style={{ position: 'absolute', left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: '50%', border: `4px solid rgba(255,255,255,${0.9 - p * 0.9})`, background: `rgba(255,255,255,${f < at + 2 ? 0.28 : 0.1 * (1 - p)})`, transform: `scale(${0.5 + p * 0.9})` }} />
}

/** Kinetic Hebrew line: words land one after another with a spring, right to left. */
export function Line({ text, at, size = 104, y = 250, gold }: { text: string; at: number; size?: number; y?: number; gold?: string }) {
  const f = useCurrentFrame(), { fps } = useVideoConfig()
  const words = text.split(' ')
  return (
    <div style={{ position: 'absolute', top: y, left: 60, right: 60, direction: 'rtl', display: 'flex', flexWrap: 'wrap', gap: '0 26px', fontFamily: 'Frank', fontWeight: 900, fontSize: size, lineHeight: 1.05, color: IVORY, textShadow: '0 6px 30px rgba(0,0,0,.65)' }}>
      {words.map((w, i) => {
        const sp = spring({ frame: f - at - i * 3, fps, config: { damping: 14, mass: 0.6, stiffness: 180 } })
        return <span key={i} style={{ display: 'inline-block', opacity: Math.min(1, sp * 1.4), transform: `translateY(${(1 - sp) * 60}px) scale(${0.8 + sp * 0.2})`, color: gold && w.includes(gold) ? GOLD : undefined }}>{w}</span>
      })}
    </div>
  )
}

/** A hand-drawn gold underline that writes itself under a word. */
const Underline = ({ at, x, y, w }: { at: number; x: number; y: number; w: number }) => {
  const f = useCurrentFrame(); const p = lerp(f, [at, at + 10], [0, 1])
  return <svg style={{ position: 'absolute', left: x, top: y, width: w, height: 30, overflow: 'visible' }}><path d={`M ${w} 18 C ${w * 0.7} 6, ${w * 0.35} 26, 0 12`} stroke={GOLD} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={w * 1.2} strokeDashoffset={w * 1.2 * (1 - p)} /></svg>
}

/** Studio: a warm key light, vignette, film grain that moves every frame. */
export function Studio({ children, light = 0.5 }: { children: ReactNode; light?: number }) {
  const f = useCurrentFrame()
  return (
    <AbsoluteFill style={{ background: '#080706', overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: `radial-gradient(70% 45% at ${50 + Math.sin(f / 40) * 6}% 58%, rgba(170,120,60,${0.22 + light * 0.1}), transparent 70%), radial-gradient(60% 40% at 50% 0%, rgba(255,240,220,0.06), transparent 70%)` }} />
      <AbsoluteFill style={{ perspective: 2600 }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(120% 80% at 50% 50%, transparent 55%, rgba(0,0,0,.7))', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile('grain.png')})`, backgroundPosition: `${(f * 137) % 512}px ${(f * 91) % 512}px`, opacity: 0.07, mixBlendMode: 'overlay', pointerEvents: 'none' }} />
    </AbsoluteFill>
  )
}

/** One shot: its own local frame, a whip-in and whip-out so cuts feel like camera moves. */
function Shot({ from, dur, children, whipIn = 'x', dir = 1 }: { from: number; dur: number; children: (f: number) => ReactNode; whipIn?: 'x' | 'y' | 'zoom' | 'none'; dir?: number }) {
  return (
    <Sequence from={from} durationInFrames={dur}>
      <Inner dur={dur} whipIn={whipIn} dir={dir}>{children}</Inner>
    </Sequence>
  )
}
function Inner({ children, dur, whipIn, dir }: { children: (f: number) => ReactNode; dur: number; whipIn: string; dir: number }) {
  const f = useCurrentFrame()
  const inP = lerp(f, [0, 7], [1, 0], Easing.out(Easing.cubic))
  const st: CSSProperties = {}
  if (whipIn === 'x') { st.transform = `translateX(${dir * inP * 900}px)`; st.filter = inP > 0.02 ? `blur(${inP * 26}px)` : undefined }
  if (whipIn === 'y') { st.transform = `translateY(${dir * inP * 1100}px)`; st.filter = inP > 0.02 ? `blur(${inP * 26}px)` : undefined }
  if (whipIn === 'zoom') { st.transform = `scale(${1 + inP * 0.6})`; st.filter = inP > 0.02 ? `blur(${inP * 18}px)` : undefined; st.opacity = 1 - inP * 0.4 }
  return <AbsoluteFill style={st}>{children(f)}</AbsoluteFill>
}

/** White flash frames on the hits. */
export const Flash = ({ at }: { at: number[] }) => {
  const f = useCurrentFrame(); const hit = at.find((a) => f >= a && f < a + 3)
  return hit != null ? <AbsoluteFill style={{ background: '#fff', opacity: 1 - (f - hit) / 3 }} /> : null
}

export function Ad() {
  const g = useCurrentFrame()
  // the whole film breathes on the beat: a tiny push on every kick
  const beat = (g % 15) / 15
  const pulse = 1 + Math.max(0, 0.012 * (1 - beat * 4))
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <style>{FONTS}</style>
      <AbsoluteFill style={{ transform: `scale(${g < 525 ? pulse : 1})` }}>
        {/* 1 — hook: the entrance, the phone turning toward you */}
        <Shot from={0} dur={45} whipIn="none">
          {(f) => (
            <Studio light={1}>
              <Phone ry={lerp(f, [0, 40], [32, -4])} rx={lerp(f, [0, 40], [8, 2])} s={lerp(f, [0, 44], [1.18, 0.86])} y={110} glare={f / 45}>
                <Entrance f={f + 40} tapAt={38} />
                <Tap f={f} at={38} x={SW / 2} y={SH - 108} />
              </Phone>
              <Line text="תפסיק לגלול." at={2} />
            </Studio>
          )}
        </Shot>
        {/* 2 — home rises */}
        <Shot from={45} dur={45} whipIn="y" dir={1}>
          {(f) => (
            <Studio>
              <Phone rx={lerp(f, [0, 45], [14, 4])} ry={-6} s={0.86} y={120}>
                <Screen name="home" y={lerp(f, [4, 44], [0, 2350], Easing.inOut(Easing.cubic))} />
              </Phone>
              <Line text="תתחיל לעלות." at={3} />
              <Underline at={14} x={560} y={372} w={300} />
            </Studio>
          )}
        </Shot>
        {/* 3 — library: slides in from the right, covers race up */}
        <Shot from={90} dur={60} whipIn="x" dir={1}>
          {(f) => (
            <Studio>
              <Phone ry={lerp(f, [0, 60], [-22, 10])} rz={lerp(f, [0, 60], [3, -2])} x={lerp(f, [0, 60], [60, -30])} s={0.84} y={130} glare={f / 60}>
                <Screen name="library" y={lerp(f, [0, 58], [900, 6800], Easing.inOut(Easing.quad))} />
              </Phone>
              <Line text="51 ספרים. במלואם." at={4} gold="51" />
            </Studio>
          )}
        </Shot>
        {/* 4 — the player: punch in on the lit sentence */}
        <Shot from={150} dur={60} whipIn="zoom">
          {(f) => (
            <Studio light={0.8}>
              <Phone s={lerp(f, [0, 16, 40, 60], [0.8, 0.8, 1.22, 1.12])} y={lerp(f, [0, 16, 40], [-60, -60, -330])} ry={lerp(f, [0, 60], [8, -8])}>
                <Screen name="player" />
                <Tap f={f} at={10} x={SW / 2} y={1003} />
              </Phone>
              <Line text="בקול. בזמן אמת." at={3} y={1560} />
            </Studio>
          )}
        </Shot>
        {/* 5 — today: the whole day drops down */}
        <Shot from={210} dur={60} whipIn="x" dir={-1}>
          {(f) => (
            <Studio>
              <Phone ry={lerp(f, [0, 60], [18, -12])} rx={6} s={0.84} y={130} glare={1 - f / 60}>
                <Screen name="today" y={lerp(f, [0, 56], [1600, 150], Easing.inOut(Easing.cubic))} />
              </Phone>
              <Line text="כל היום במקום אחד." at={4} />
            </Studio>
          )}
        </Shot>
        {/* 6 — journey map: tilt back, climb fast */}
        <Shot from={270} dur={60} whipIn="y" dir={-1}>
          {(f) => (
            <Studio light={0.9}>
              <Phone rx={lerp(f, [0, 60], [24, 8])} ry={lerp(f, [0, 60], [-10, 6])} s={0.86} y={140}>
                <Screen name="journey" y={lerp(f, [0, 58], [7600, 900], Easing.inOut(Easing.quad))} />
              </Phone>
              <Line text="מפה. שלב אחרי שלב." at={4} />
            </Studio>
          )}
        </Shot>
        {/* 7 — streak: straight on, push into the flame */}
        <Shot from={330} dur={45} whipIn="zoom">
          {(f) => (
            <Studio light={1.2}>
              <Phone s={lerp(f, [0, 45], [0.86, 1.04])} y={lerp(f, [0, 45], [150, 260])}>
                <Screen name="streak" />
              </Phone>
              <Line text="רצף שלא נשבר." at={3} />
            </Studio>
          )}
        </Shot>
        {/* 8 — body, money, mind: three hard cuts, alternating sides */}
        {[
          ['body', 'גוף.', 1, 0, 900],
          ['wealth', 'כסף.', -1, 0, 900],
          ['breathe', 'ראש.', 1, 0, 0],
        ].map(([name, word, d, y0, y1], i) => (
          <Shot key={i} from={375 + i * 25} dur={25} whipIn="x" dir={d as number}>
            {(f) => (
              <Studio light={i === 2 ? 1.3 : 0.6}>
                <Phone ry={(d as number) * lerp(f, [0, 25], [-16, 8])} s={0.88} y={130} x={(d as number) * lerp(f, [0, 25], [-40, 40])}>
                  <Screen name={name as string} y={lerp(f, [0, 25], [y0 as number, y1 as number])} />
                </Phone>
                <Line text={word as string} at={1} size={150} />
              </Studio>
            )}
          </Shot>
        ))}
        {/* 9 — three phones, parallax up and down, camera drifting */}
        <Shot from={450} dur={75} whipIn="zoom">
          {(f) => (
            <Studio light={1}>
              <AbsoluteFill style={{ transform: `translateX(${lerp(f, [0, 75], [160, -160])}px) rotateY(${lerp(f, [0, 75], [10, -10])}deg)`, transformStyle: 'preserve-3d' }}>
                <Phone s={0.6} x={-560} y={lerp(f, [0, 75], [220, 120])} ry={18}><Screen name="today" y={lerp(f, [0, 75], [0, 1500])} /></Phone>
                <Phone s={0.66} x={0} y={lerp(f, [0, 75], [60, 160])}><Screen name="home" y={lerp(f, [0, 75], [1900, 300])} /></Phone>
                <Phone s={0.6} x={560} y={lerp(f, [0, 75], [220, 120])} ry={-18}><Screen name="journey" y={lerp(f, [0, 75], [5200, 1600])} /></Phone>
              </AbsoluteFill>
              <Line text="הכל במקום אחד. כל יום." at={6} size={92} y={220} />
            </Studio>
          )}
        </Shot>
        {/* 10 — the stop: everything falls away into one beat of silence */}
        <Shot from={525} dur={30} whipIn="none">
          {(f) => (
            <Studio light={lerp(f, [0, 30], [1, 0])}>
              <Phone s={lerp(f, [0, 30], [0.66, 0.4], Easing.in(Easing.cubic))} rz={lerp(f, [0, 30], [0, -18], Easing.in(Easing.cubic))} y={lerp(f, [0, 30], [160, 1400], Easing.in(Easing.cubic))} blur={lerp(f, [12, 30], [0, 14])}>
                <Entrance f={f + 300} />
              </Phone>
            </Studio>
          )}
        </Shot>
        {/* 11 — end card: icon, name, the line */}
        <Shot from={555} dur={75} whipIn="none">
          {(f) => {
            const { fps } = { fps: 30 }
            const sp = spring({ frame: f, fps, config: { damping: 11, mass: 0.7, stiffness: 160 } })
            return (
              <Studio light={0.9}>
                <Img src={staticFile('icon-512.png')} style={{ position: 'absolute', left: '50%', top: 560, width: 300, height: 300, marginLeft: -150, borderRadius: 68, transform: `scale(${0.6 + sp * 0.4})`, opacity: Math.min(1, sp * 1.5), boxShadow: '0 40px 90px rgba(0,0,0,.8), 0 0 80px rgba(201,161,92,.25)' }} />
                <div style={{ position: 'absolute', top: 920, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Frank', fontWeight: 900, fontSize: 150, color: IVORY, opacity: lerp(f, [4, 14], [0, 1]), transform: `translateY(${lerp(f, [4, 18], [40, 0])}px)` }}>המסע שלי</div>
                <div style={{ position: 'absolute', top: 1110, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Heebo', fontWeight: 400, fontSize: 52, color: 'rgba(241,235,223,.8)', opacity: lerp(f, [16, 26], [0, 1]) }}>51 ספרים. תוכנית יומית. הכל בקול.</div>
                <div style={{ position: 'absolute', top: 1260, left: '50%', width: 520, marginLeft: -260, height: 110, borderRadius: 70, background: 'linear-gradient(180deg,#f4eee2,#ddd2bd)', display: 'grid', placeItems: 'center', fontFamily: 'Heebo', fontWeight: 700, fontSize: 50, color: '#14120e', direction: 'rtl', opacity: lerp(f, [26, 34], [0, 1]), transform: `scale(${lerp(f, [26, 36], [0.85, 1])})` }}>מתחילים היום</div>
              </Studio>
            )
          }}
        </Shot>
      </AbsoluteFill>
      <Flash at={[45, 150, 330, 555]} />
      <Audio src={staticFile('music.wav')} />
    </AbsoluteFill>
  )
}
