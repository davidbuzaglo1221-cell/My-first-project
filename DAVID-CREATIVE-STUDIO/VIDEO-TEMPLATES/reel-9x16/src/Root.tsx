import React from "react";
import { Composition, Still } from "remotion";
import { Reel, Cover } from "./Reel";
import { ReelProps, totalFrames } from "./types";
import defaults from "../reel.json";

const d = defaults as unknown as ReelProps;

export const Root: React.FC = () => (
  <>
    <Composition
      id="Reel"
      component={Reel}
      width={1080}
      height={1920}
      fps={d.fps ?? 30}
      durationInFrames={totalFrames(d, d.fps ?? 30)}
      defaultProps={d}
      calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(props, props.fps ?? 30), fps: props.fps ?? 30 })}
    />
    <Still id="Cover" component={Cover} width={1080} height={1920} defaultProps={d} />
  </>
);
