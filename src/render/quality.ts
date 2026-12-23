export type QualityId = 'low' | 'high' | 'ultra';

export interface Quality {
  id: QualityId;
  /** GLSL `QL`. */
  level: number;
  /** Multiplies instance counts. */
  density: number;
  pixelRatio: number;
  msaa: number;
  env: number;
  cinematic: boolean;
  bloomLevels: number;
}

export const QUALITIES: Record<QualityId, Quality> = {
  low: { id: 'low', level: 0, density: 0.45, pixelRatio: 0.72, msaa: 0, env: 64, cinematic: false, bloomLevels: 5 },
  high: { id: 'high', level: 1, density: 1, pixelRatio: 1, msaa: 4, env: 128, cinematic: false, bloomLevels: 7 },
  ultra: { id: 'ultra', level: 2, density: 1.4, pixelRatio: 1.5, msaa: 4, env: 256, cinematic: true, bloomLevels: 8 },
};
