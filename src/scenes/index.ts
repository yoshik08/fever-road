import { BEDSIDES, LAST_STRING } from './bedside';
import type { Film } from './film';
import { FINALE } from './finale';
import { OPENING } from './opening';

/** Every film, for tests and for watching them again. */
export const FILMS: readonly Film[] = [OPENING, ...BEDSIDES, LAST_STRING, FINALE];
