// Every scene receives the same base props. A scene is a pure function of `t`.
export type SceneProps<P = {}> = P & {
  t: number; // seconds since the scene started (Sequence-local)
  dur: number; // scene length in seconds
  accent: string; // act accent from tokens.ACT_ACCENT
};
