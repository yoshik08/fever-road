export type QualityId = 'low' | 'high' | 'ultra';

export interface Quality {
  id: QualityId;
  /** GLSL `QL`. */
  level: number;
  /** Multiplies instance counts. */
  density: number;
  /** Points of the world for each one of the page. Above 1 more than the screen has are drawn and boiled down, which is as sharp as it gets. */
  pixelRatio: number;
  msaa: number;
  env: number;
  /** Milliseconds between two faces of the reflection. */
  mirror: number;
  bloomLevels: number;
  /** Most points on the screen the last pass fills, in millions. */
  show: number;
  /** Points across the map of the sun's shadows. 0 has none. */
  shade: number;
  /** Size of the picture in the road, as a share of the real one. 0 shows only the sky in it. */
  glass: number;
  /** Whether scenery beside the road is seen in it as well, or only what is on it. */
  sights: boolean;
}

export const QUALITIES: Record<QualityId, Quality> = {
  low: { id: 'low', level: 0, density: 0.45, pixelRatio: 0.72, msaa: 0, env: 64, mirror: 70, bloomLevels: 5, show: 2.8, shade: 0, glass: 0, sights: false },
  high: { id: 'high', level: 1, density: 1, pixelRatio: 1, msaa: 4, env: 128, mirror: 32, bloomLevels: 7, show: 4.2, shade: 2048, glass: 0.5, sights: true },
  ultra: { id: 'ultra', level: 2, density: 1.4, pixelRatio: 1.4, msaa: 4, env: 256, mirror: 15, bloomLevels: 8, show: 8.4, shade: 3072, glass: 0.5, sights: true },
};
