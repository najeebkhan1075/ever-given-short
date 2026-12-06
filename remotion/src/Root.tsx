import React from "react";
import { Composition } from "remotion";
import { EverGivenShort, EVERGIVEN_FRAMES } from "./videos/evergiven/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="EverGivenShort" component={EverGivenShort} durationInFrames={EVERGIVEN_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
