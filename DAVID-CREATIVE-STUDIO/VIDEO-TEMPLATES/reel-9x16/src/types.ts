export type Move = "in" | "out" | "left" | "right" | "up" | "down";
export type Transition = "fade" | "slide" | "wipe" | "flash" | "cut";
export type Scene = { photo: string; seconds: number; move?: Move; headline?: string; headlinePos?: "top" | "center"; caption?: string; transition?: Transition };
export type ReelProps = {
  title: string;
  grade?: "sepia" | "cinematic" | "mono" | "warm" | "none";
  fps?: number;
  music?: { src: string; volume?: number; credit?: string };
  ambience?: { src: string; volume?: number };
  scenes: Scene[];
  cover?: { photo: string; kicker?: string; title: string };
};
export const TRANSITION_FRAMES = 8;
export const totalFrames = (p: ReelProps, fps: number) => {
  const sum = p.scenes.reduce((a, s) => a + Math.round(s.seconds * fps), 0);
  const overlaps = p.scenes.slice(0, -1).filter((s) => (s.transition ?? "fade") !== "cut").length;
  return sum - overlaps * TRANSITION_FRAMES;
};
