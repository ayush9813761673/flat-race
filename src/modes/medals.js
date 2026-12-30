// Bronze, silver and gold for playing alone.
import { MODES } from './index.js';

export const MEDALS = ['bronze', 'silver', 'gold'];
/** 0 for none, 3 for gold. */
export const medalOf = (mode, score) => MODES[mode].medals.filter((m) => score >= m).length;
export function medalFor(mode, score) {
  const n = medalOf(mode, score), per = mode === 'drift' ? ' points a lap' : ' gates', next = MODES[mode].medals[n];
  return ` ${n ? `That is ${MEDALS[n - 1]}.` : ''}${next ? ` ${MEDALS[n][0].toUpperCase() + MEDALS[n].slice(1)} needs ${next.toLocaleString('en')}${per}.` : ''}`;
}
