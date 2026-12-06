export const CHECKOUT_TABLE: Record<number, string | null> = {
  170: 'T20 T20 Bull',
  169: null,
  168: null,
  166: null,
  165: null,
  163: null,
  162: null,
  159: null,
  167: 'T20 T19 Bull',
  164: 'T20 T18 Bull',
  161: 'T20 T17 Bull',
  160: 'T20 T20 D20',
  158: 'T20 T20 D19',
  157: 'T20 T19 D20',
  156: 'T20 T20 D18',
  155: 'T20 T19 D19',
  154: 'T20 T18 D20',
  153: 'T20 T19 D18',
  152: 'T20 T20 D16',
  151: 'T20 T17 D20',
  150: 'T20 T18 D18',
  149: 'T20 T19 D16',
  148: 'T20 T16 D20',
  147: 'T20 T17 D18',
  146: 'T20 T18 D16',
  145: 'T20 T15 D20',
  144: 'T20 T20 D12',
  143: 'T20 T17 D16',
  142: 'T20 T14 D20',
  141: 'T20 T19 D12',
  140: 'T20 T20 D10',
  139: 'T19 T14 D20',
  138: 'T20 T18 D12',
  137: 'T20 T19 D10',
  136: 'T20 T20 D8',
  135: 'T20 T17 D12',
  134: 'T20 T14 D16',
  133: 'T20 T19 D8',
  132: 'T20 T16 D12',
  131: 'T20 T13 D16',
  130: 'T20 T18 D8',
  129: 'T19 T16 D12',
  128: 'T18 T14 D16',
  127: 'T20 T17 D8',
  126: 'T19 T19 D6',
  125: '25 T20 D20',
  124: 'T20 T16 D8',
  123: 'T19 T16 D9',
  122: 'T18 T18 D7',
  121: 'T20 T11 D14',
  120: 'T20 20 D20',
  119: 'T19 T12 D13',
  118: 'T20 18 D20',
  117: 'T20 17 D20',
  116: 'T20 16 D20',
  115: 'T20 15 D20',
  114: 'T20 14 D20',
  113: 'T20 13 D20',
  112: 'T20 12 D20',
  111: 'T20 19 D16',
  110: 'T20 10 D20',
  109: 'T20 9 D20',
  108: 'T20 16 D16',
  107: 'T19 10 D20',
  106: 'T20 6 D20',
  105: 'T20 13 D16',
  104: 'T18 10 D20',
  103: 'T19 6 D20',
  102: 'T20 10 D16',
  101: 'T17 10 D20',
  100: 'T20 D20',
  99: 'T19 10 D16',
  98: 'T20 D19',
  97: 'T19 D20',
  96: 'T20 D18',
  95: 'T19 D19',
  94: 'T18 D20',
  93: 'T19 D18',
  92: 'T20 D16',
  91: 'T17 D20',
  90: 'T20 D15',
  89: 'T19 D16',
  88: 'T20 D14',
  87: 'T17 D18',
  86: 'T18 D16',
  85: 'T15 D20',
  84: 'T20 D12',
  83: 'T17 D16',
  82: 'T14 D20',
  81: 'T19 D12',
  80: 'T20 D10',
  79: 'T13 D20',
  78: 'T18 D12',
  77: 'T19 D10',
  76: 'T20 D8',
  75: 'T17 D12',
  74: 'T14 D16',
  73: 'T19 D8',
  72: 'T16 D12',
  71: 'T13 D16',
  70: 'T10 D20',
  69: 'T15 D12',
  68: 'T16 D10',
  67: 'T17 D8',
  66: 'T10 D18',
  65: '25 D20',
  64: 'T16 D8',
  63: 'T13 D12',
  62: 'T10 D16',
  61: '25 D18',
  60: '20 D20',
  59: '19 D20',
  58: '18 D20',
  57: '17 D20',
  56: '16 D20',
  55: '15 D20',
  54: '14 D20',
  53: '13 D20',
  52: '12 D20',
  51: '19 D16',
  50: '10 D20',
  49: '17 D16',
  48: '16 D16',
  47: '15 D16',
  46: '14 D16',
  45: '13 D16',
  44: '12 D16',
  43: '11 D16',
  42: '10 D16',
  41: '9 D16',
  39: '7 D16',
  37: '5 D16',
  35: '3 D16',
  33: '1 D16',
  31: '15 D8',
  29: '13 D8',
  27: '11 D8',
  25: '9 D8',
  23: '7 D8',
  21: '5 D8',
  19: '3 D8',
  17: '1 D8',
  15: '7 D4',
  13: '5 D4',
  11: '3 D4',
  9: '1 D4',
  7: '3 D2',
  5: '1 D2',
  3: '1 D1',
};

const IMPOSSIBLE_SCORES = new Set([
  179, 178, 176, 175, 173, 172, 169, 166, 163,
]);

export function getCheckoutSuggestion(
  remaining: number,
  dartsLeft = 3,
): string | null {
  if (remaining > 170 || remaining < 2) return null;
  if (!Number.isInteger(dartsLeft) || dartsLeft < 1 || dartsLeft > 3) {
    return null;
  }
  if (remaining === 50 && dartsLeft === 1) return 'Bull';
  if (remaining <= 40 && remaining % 2 === 0) return `D${remaining / 2}`;

  const suggestion = CHECKOUT_TABLE[remaining];
  if (!suggestion || suggestion.split(' ').length > dartsLeft) return null;
  return suggestion;
}

export interface TurnEvaluation {
  valid: boolean;
  error?: string;
  newRemaining: number;
  isBust: boolean;
  isCheckout: boolean;
  is180: boolean;
}

export type CheckoutMode = 'DOUBLE_OUT' | 'STRAIGHT_OUT';

export interface DartThrow {
  score: number;
  isDouble?: boolean;
}

export interface LegPlayer {
  id: string;
  name?: string;
  remainingScore: number;
  legsWon: number;
  dartsThrown: number;
  dartsInTurn: number;
  turnPoints: number;
  turnStartRemaining: number;
}

export interface DartLogEntry extends DartThrow {
  playerId: string;
  remainingBefore: number;
  remainingAfter: number;
  bust: boolean;
}

export interface LegState {
  startingScore: number;
  remainingScore: number;
  checkoutMode: CheckoutMode;
  throws: DartThrow[];
  players: LegPlayer[];
  currentPlayerIndex: number;
  startingPlayerIndex: number;
  winnerIndex: number | null;
  dartLog: DartLogEntry[];
  lastEvent: { type: string; checkoutPoints?: number } | null;
  isFinished: boolean;
  isBust: boolean;
}

export function createLegState(
  startingScore = 501,
  checkoutMode: CheckoutMode = 'DOUBLE_OUT',
  players: Array<{ id: string; name?: string; legsWon?: number }> = [],
  startingPlayerIndex = 0,
): LegState {
  if (!Number.isInteger(startingScore) || startingScore < 1) {
    throw new RangeError('Wynik początkowy musi być dodatnią liczbą całkowitą.');
  }
  if (checkoutMode !== 'DOUBLE_OUT' && checkoutMode !== 'STRAIGHT_OUT') {
    throw new RangeError('Nieobsługiwany tryb zamknięcia lega.');
  }
  if (players.length !== 0 && players.length !== 2) {
    throw new RangeError('Leg musi rozgrywać dokładnie dwóch graczy.');
  }
  if (
    !Number.isInteger(startingPlayerIndex) ||
    startingPlayerIndex < 0 ||
    (players.length === 2 && startingPlayerIndex > 1)
  ) {
    throw new RangeError('Nieprawidłowy indeks rozpoczynającego gracza.');
  }

  const legPlayers = players.map((player) => ({
    id: player.id,
    name: player.name,
    remainingScore: startingScore,
    legsWon: player.legsWon || 0,
    dartsThrown: 0,
    dartsInTurn: 0,
    turnPoints: 0,
    turnStartRemaining: startingScore,
  }));

  return {
    startingScore,
    remainingScore: startingScore,
    checkoutMode,
    throws: [],
    players: legPlayers,
    currentPlayerIndex: startingPlayerIndex,
    startingPlayerIndex,
    winnerIndex: null,
    dartLog: [],
    lastEvent: null,
    isFinished: false,
    isBust: false,
  };
}

export function throwDart(
  state: LegState,
  dart: DartThrow,
  checkoutMode: CheckoutMode = state.checkoutMode,
): LegState {
  if (state.isFinished) return state;
  if (checkoutMode !== 'DOUBLE_OUT' && checkoutMode !== 'STRAIGHT_OUT') {
    throw new RangeError('Nieobsługiwany tryb zamknięcia lega.');
  }
  if (!Number.isInteger(dart.score) || dart.score < 0 || dart.score > 60) {
    throw new RangeError('Wynik lotki musi być liczbą całkowitą od 0 do 60.');
  }

  const throws = [...state.throws, { ...dart }];
  if (state.players.length === 0) {
    const remainingScore = state.remainingScore - dart.score;
    const isBust =
      remainingScore < 0 ||
      (checkoutMode === 'DOUBLE_OUT' &&
        (remainingScore === 1 ||
          (remainingScore === 0 && !dart.isDouble)));
    return {
      ...state,
      checkoutMode,
      throws,
      remainingScore: isBust ? state.remainingScore : remainingScore,
      isFinished: !isBust && remainingScore === 0,
      isBust,
      lastEvent:
        !isBust && remainingScore === 0
          ? {
              type: 'CHECKOUT',
              checkoutPoints: state.remainingScore,
            }
          : { type: isBust ? 'BUST' : 'DART' },
    };
  }

  const players = state.players.map((player) => ({ ...player }));
  const player = players[state.currentPlayerIndex];
  const remainingBefore = player.remainingScore;
  const remainingAfter = remainingBefore - dart.score;
  const isBust =
    remainingAfter < 0 ||
    (checkoutMode === 'DOUBLE_OUT' &&
      (remainingAfter === 1 ||
        (remainingAfter === 0 && !dart.isDouble)));
  player.dartsThrown += 1;
  player.dartsInTurn += 1;
  player.turnPoints += dart.score;

  const dartLog = [
    ...state.dartLog,
    {
      ...dart,
      playerId: player.id,
      remainingBefore,
      remainingAfter: isBust ? player.turnStartRemaining : remainingAfter,
      bust: isBust,
    },
  ];

  if (isBust) {
    player.remainingScore = player.turnStartRemaining;
    player.dartsInTurn = 0;
    player.turnPoints = 0;
    const currentPlayerIndex = (state.currentPlayerIndex + 1) % players.length;
    players[currentPlayerIndex] = {
      ...players[currentPlayerIndex],
      turnStartRemaining: players[currentPlayerIndex].remainingScore,
    };
    return {
      ...state,
      checkoutMode,
      throws,
      players,
      currentPlayerIndex,
      remainingScore: players[currentPlayerIndex].remainingScore,
      dartLog,
      lastEvent: { type: 'BUST' },
      isBust: true,
    };
  }

  player.remainingScore = remainingAfter;
  if (remainingAfter === 0) {
    player.legsWon += 1;
    return {
      ...state,
      checkoutMode,
      throws,
      players,
      remainingScore: 0,
      winnerIndex: state.currentPlayerIndex,
      dartLog,
      lastEvent: {
        type: 'CHECKOUT',
        checkoutPoints: player.turnStartRemaining,
      },
      isFinished: true,
      isBust: false,
    };
  }

  let currentPlayerIndex = state.currentPlayerIndex;
  if (player.dartsInTurn === 3) {
    player.dartsInTurn = 0;
    player.turnPoints = 0;
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    players[currentPlayerIndex] = {
      ...players[currentPlayerIndex],
      turnStartRemaining: players[currentPlayerIndex].remainingScore,
    };
  }

  return {
    ...state,
    checkoutMode,
    throws,
    players,
    currentPlayerIndex,
    remainingScore: players[currentPlayerIndex].remainingScore,
    dartLog,
    lastEvent: { type: 'DART' },
    isBust: false,
  };
}

export function undoLastDart(state: LegState): LegState {
  if (state.throws.length === 0) return state;

  const previousThrows = state.throws.slice(0, -1);
  let restored = createLegState(
    state.startingScore,
    state.checkoutMode,
    state.players.map((player, index) => ({
      id: player.id,
      name: player.name,
      legsWon:
        player.legsWon -
        (state.isFinished && state.winnerIndex === index ? 1 : 0),
    })),
    state.startingPlayerIndex,
  );
  for (const dart of previousThrows) {
    restored = throwDart(restored, dart, state.checkoutMode);
  }
  return restored;
}

export function evaluateTurn(
  currentRemaining: number,
  scored: number,
  checkoutMode: CheckoutMode = 'DOUBLE_OUT',
): TurnEvaluation {
  if (checkoutMode !== 'DOUBLE_OUT' && checkoutMode !== 'STRAIGHT_OUT') {
    throw new RangeError('Nieobsługiwany tryb zamknięcia lega.');
  }
  if (scored < 0 || scored > 180 || IMPOSSIBLE_SCORES.has(scored)) {
    return {
      valid: false,
      error: 'Niemożliwy wynik z 3 lotek',
      newRemaining: currentRemaining,
      isBust: false,
      isCheckout: false,
      is180: false,
    };
  }

  const next = currentRemaining - scored;

  // W Double Out pozostawienie jednego punktu również jest furą.
  if (
    next < 0 ||
    (checkoutMode === 'DOUBLE_OUT' && next === 1)
  ) {
    return {
      valid: true,
      newRemaining: currentRemaining,
      isBust: true,
      isCheckout: false,
      is180: false,
    };
  }

  // Wygrana lega (musi dać się zamknąć podwójną)
  if (next === 0) {
    if (checkoutMode === 'STRAIGHT_OUT') {
      return {
        valid: true,
        newRemaining: 0,
        isBust: false,
        isCheckout: true,
        is180: scored === 180,
      };
    }
    const canCheckout = getCheckoutSuggestion(currentRemaining) !== null;
    if (!canCheckout) {
      return {
        valid: false,
        error: `Z ${currentRemaining} nie da się zejść na podwójnej`,
        newRemaining: currentRemaining,
        isBust: false,
        isCheckout: false,
        is180: false,
      };
    }
    return {
      valid: true,
      newRemaining: 0,
      isBust: false,
      isCheckout: true,
      is180: scored === 180,
    };
  }

  return {
    valid: true,
    newRemaining: next,
    isBust: false,
    isCheckout: false,
    is180: scored === 180,
  };
}
