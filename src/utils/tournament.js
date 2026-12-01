export const CHECKOUT_MODES = {
  DOUBLE_OUT: 'DOUBLE_OUT',
  STRAIGHT_OUT: 'STRAIGHT_OUT',
};

export {
  calculatePlacements,
  createBracket,
  rankPlayers,
} from './bracketGenerator.js';
export { calculateLeaguePoints } from './statsCalculator.js';
