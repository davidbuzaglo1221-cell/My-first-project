import React from "react";
import {
  AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing,
} from "remotion";
import { TransitionSeries, linearTiming, TransitionPresentation } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Lottie, LottieAnimationData } from "@remotion/lottie";
import { ReelProps, Scene, TRANSITION_FRAMES } from "./types";
import { GOLD, IVORY, SANS, SERIF, loadFonts } from "./fonts";
import underline from "../public/gold-underline.json";

const GRADES: Record<string, string> = {
  sepia: "sepia(0.45) saturate(0.75) contrast(1.12) brightness(0.92)",
  cinematic: "saturate(0.85) contrast(1.15) brightness(0.95) hue-rotate(-4deg)",
  mono: "grayscale(1) contrast(1.2) brightness(0.95)",
  warm: "sepia(0.2) saturate(1.05) contrast(1.08)",
  none: "none",
};

/** Camera move over the whole scene + a short "punch" on entry. */
const Camera: React.FC<{ scene: Scene; frames: number; grade: string }> = ({ scene, frames, grade }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(f, [0, frames], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const punch = 1 + 0.06 * (1 - spring({ frame: f, fps, config: { damping: 18, stiffness: 160 } }));
  const m = scene.move ?? "in";
  const scale = (m === "in" ? 1.06 + 0.1 * p : m === "out" ? 1.16 - 0.1 * p : 1.12) * punch;
  const dx = m === "left" ? 40 - 80 * p : m === "right" ? -40 + 80 * p : 0;
  const dy = m === "up" ? 50 - 100 * p : m === "down" ? -50 + 100 * p : 0;
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#0b0a09" }}>
      <Img src={staticFile(scene.photo)} style={{
        width: "100%", height: "100%", objectFit: "cover", filter: GRADES[grade] ?? "none",
        transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
      }} />
    </AbsoluteFill>
  );
};

/** Serif headline: each word rises out of a mask, then a gold line draws under it (Lottie). */
const KineticHeadline: React.FC<{ text: string; pos?: "top" | "center" }> = ({ text, pos = "top" }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");
  return (
    <AbsoluteFill style={{ justifyContent: pos === "top" ? "flex-start" : "center", alignItems: "center", paddingTop: pos === "top" ? 250 : 0,
      background: pos === "top" ? "linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 32%)" : undefined }}>
      <div dir="rtl" style={{ display: "flex", gap: 26, flexWrap: "wrap", justifyContent: "center", padding: "0 70px" }}>
        {words.map((w, i) => {
          const s = spring({ frame: f - i * 3, fps, config: { damping: 15, stiffness: 140 } });
          return (
            <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: 18 }}>
              <span style={{
                display: "inline-block", fontFamily: SERIF, fontWeight: 900, fontSize: 150, lineHeight: 1.05, color: IVORY,
                transform: `translateY(${(1 - s) * 110}%)`, filter: `blur(${(1 - s) * 6}px)`,
                textShadow: "0 6px 40px rgba(0,0,0,0.55)",
              }}>{w}</span>
            </span>
          );
        })}
      </div>
      <div style={{ width: 480, height: 40, marginTop: 4, opacity: 0.95 }}>
        <Sequence from={Math.round(0.25 * fps)} layout="none">
          <Lottie animationData={underline as unknown as LottieAnimationData} loop={false} style={{ width: 480, height: 40 }} />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

/** Word-by-word RTL caption: the spoken word is gold, the rest ivory; each word pops on entry. */
const Captions: React.FC<{ text: string; frames: number }> = ({ text, frames }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");
  const per = Math.max(4, Math.floor((frames - 6) / words.length));
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 430 }}>
      <div dir="rtl" style={{ display: "flex", gap: 18, flexWrap: "wrap", justifyContent: "center", maxWidth: 900 }}>
        {words.map((w, i) => {
          const start = 3 + i * per;
          const s = spring({ frame: f - start, fps, config: { damping: 14, stiffness: 220 } });
          const active = f >= start && f < start + per;
          return (
            <span key={i} style={{
              fontFamily: SANS, fontWeight: 800, fontSize: 74, color: active ? GOLD : IVORY,
              opacity: f < start ? 0 : 1, transform: `scale(${0.7 + 0.3 * s})`,
              textShadow: "0 3px 18px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)",
            }}>{w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Vignette + animated film grain: the "real camera" layer that keeps it from looking synthetic. */
const Finish: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.62) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 35%)" }} />
      <svg width="1080" height="1920" style={{ position: "absolute", opacity: 0.13, mixBlendMode: "overlay" }}>
        <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 12} /></filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
};

const Flash: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ backgroundColor: "#fff", opacity: interpolate(f, [0, 2, 7], [0, 0.85, 0], { extrapolateRight: "clamp" }) }} />;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const presentation = (t: string): TransitionPresentation<any> =>
  t === "slide" ? slide({ direction: "from-left" }) : t === "wipe" ? wipe({ direction: "from-right" }) : (fade() as TransitionPresentation<any>);

export const Reel: React.FC<ReelProps> = (props) => {
  loadFonts();
  const { fps } = useVideoConfig();
  const grade = props.grade ?? "sepia";

  // Timeline: where each scene starts (accounting for transition overlaps) → SFX cue points.
  const starts: number[] = [];
  let acc = 0;
  props.scenes.forEach((s, i) => {
    starts.push(acc);
    acc += Math.round(s.seconds * fps) - (i < props.scenes.length - 1 && (s.transition ?? "fade") !== "cut" ? TRANSITION_FRAMES : 0);
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <TransitionSeries>
        {props.scenes.map((s, i) => {
          const frames = Math.round(s.seconds * fps);
          const t = s.transition ?? "fade";
          const out = [
            <TransitionSeries.Sequence key={`s${i}`} durationInFrames={frames}>
              <Camera scene={s} frames={frames} grade={grade} />
              <Finish />
              {s.headline ? <KineticHeadline text={s.headline} pos={s.headlinePos} /> : null}
              {s.caption ? <Captions text={s.caption} frames={frames} /> : null}
            </TransitionSeries.Sequence>,
          ];
          if (i < props.scenes.length - 1 && t !== "cut")
            out.push(<TransitionSeries.Transition key={`t${i}`} presentation={presentation(t)} timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })} />);
          return out;
        })}
      </TransitionSeries>

      {/* Flash frames on "flash" cuts */}
      {props.scenes.map((s, i) => (s.transition === "flash" && i < props.scenes.length - 1 ? (
        <Sequence key={`f${i}`} from={starts[i + 1]} durationInFrames={8}><Flash /></Sequence>
      ) : null))}

      {/* Sound design: music bed, room tone, whoosh on every move, impact on the hook, riser into the last scene */}
      {props.music ? <Audio src={staticFile(props.music.src)} volume={(f) => interpolate(f, [0, 6, acc - 20, acc], [0, props.music!.volume ?? 0.5, props.music!.volume ?? 0.5, 0], { extrapolateRight: "clamp" })} /> : null}
      {props.ambience ? <Audio src={staticFile(props.ambience.src)} volume={props.ambience.volume ?? 0.3} /> : null}
      <Sequence from={2}><Audio src={staticFile("sfx/impact-heavy-01.wav")} volume={0.9} /></Sequence>
      {starts.slice(1).map((st, i) => (
        <Sequence key={`w${i}`} from={Math.max(0, st - 8)}><Audio src={staticFile(i % 2 ? "sfx/whoosh-fast-02.wav" : "sfx/whoosh-fast-01.wav")} volume={0.7} /></Sequence>
      ))}
      {starts.length > 1 ? <Sequence from={Math.max(0, starts[starts.length - 1] - Math.round(1.2 * fps))}><Audio src={staticFile("sfx/riser-1s-01.wav")} volume={0.55} /></Sequence> : null}
    </AbsoluteFill>
  );
};

/** Cover / thumbnail still — same grade and type system as the reel. */
export const Cover: React.FC<ReelProps> = (props) => {
  loadFonts();
  const c = props.cover ?? { photo: props.scenes[0].photo, title: props.title };
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Img src={staticFile(c.photo)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: GRADES[props.grade ?? "sepia"], transform: "scale(1.08)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.1) 55%, rgba(0,0,0,0.35) 100%)" }} />
      <AbsoluteFill dir="rtl" style={{ justifyContent: "flex-end", padding: "0 90px 300px" }}>
        {c.kicker ? <div style={{ fontFamily: SANS, fontWeight: 400, fontSize: 40, color: GOLD, marginBottom: 18 }}>{c.kicker}</div> : null}
        <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 170, lineHeight: 1, color: IVORY }}>{c.title}</div>
        <div style={{ width: 220, height: 5, background: GOLD, marginTop: 36 }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
