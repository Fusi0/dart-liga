const VALUES = Array.from({ length: 20 }, (_, index) => index + 1);
const DARTS = [
  ...VALUES.map((value) => ({ token: `T${value}`, points: value * 3 })),
  ...VALUES.map((value) => ({
    token: `D${value}`,
    points: value * 2,
    isDouble: true,
  })),
  ...VALUES.map((value) => ({ token: `S${value}`, points: value })),
  { token: 'BULL', points: 50, isDouble: true },
  { token: '25', points: 25 },
];

function parseDart(input) {
  if (input && typeof input === 'object') {
    const points = Number(input.score ?? input.points);
    if (!Number.isInteger(points) || points < 0 || points > 60) {
      throw new RangeError('Wynik lotki musi być liczbą całkowitą od 0 do 60.');
    }
    return {
      token: input.notation || String(points),
      points,
      isDouble: Boolean(input.isDouble),
      isTriple: Boolean(input.isTriple),
    };
  }

  if (input === 'MISS' || input === '0') {
    return { token: 'MISS', points: 0 };
  }
  if (input === '25') return { token: '25', points: 25 };
  if (input === 'BULL') {
    return { token: 'BULL', points: 50, isDouble: true };
  }

  const parsed = /^([SDT])(\d{1,2})$/.exec(input || '');
  if (!parsed) throw new RangeError('Nieprawidłowy zapis lotki.');
  const number = Number(parsed[2]);
  if (number < 1 || number > 20) {
    throw new RangeError('Numer sektora musi mieścić się w zakresie 1–20.');
  }
  const multiplier = parsed[1] === 'T' ? 3 : parsed[1] === 'D' ? 2 : 1;
  return {
    token: input,
    points: number * multiplier,
    isDouble: parsed[1] === 'D',
    isTriple: parsed[1] === 'T',
  };
}

function initialPlayer(player, startingScore) {
  return {
    id: player.id,
    name: player.name || player.nickname || 'Gracz',
    nickname: player.nickname || null,
    score: startingScore,
    remainingScore: startingScore,
    legsWon: Number(player.legsWon) || 0,
    dartsThrown: 0,
    dartsInTurn: 0,
    turnStartScore: startingScore,
    isTurnActive: false,
    turns: [],
  };
}

export function createLegState(
  startingScore = 501,
  checkoutMode = 'DOUBLE_OUT',
  players = [],
  startingPlayerIndex = 0,
) {
  if (startingScore && typeof startingScore === 'object') {
    const options = startingScore;
    startingScore = options.startingScore ?? 501;
    checkoutMode = options.checkoutMode ?? 'DOUBLE_OUT';
    players = options.players ?? [];
    startingPlayerIndex = options.startingPlayerIndex ?? 0;
  }
  if (!Number.isInteger(startingScore) || startingScore < 1) {
    throw new RangeError('Wynik początkowy musi być dodatnią liczbą całkowitą.');
  }
  if (!['DOUBLE_OUT', 'STRAIGHT_OUT'].includes(checkoutMode)) {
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

  const initialPlayers = players.map((player) => ({
    id: player.id,
    name: player.name || player.nickname || 'Gracz',
    nickname: player.nickname || null,
    legsWon: Number(player.legsWon) || 0,
  }));
  const statePlayers = initialPlayers.map((player) =>
    initialPlayer(player, startingScore),
  );
  return {
    startingScore,
    checkoutMode,
    players: statePlayers,
    currentPlayerIndex: startingPlayerIndex,
    startingPlayerIndex,
    remainingScore: startingScore,
    status: 'ACTIVE',
    isFinished: false,
    isBust: false,
    winnerIndex: null,
    throws: [],
    dartLog: [],
    lastEvent: null,
    initialPlayers,
  };
}

export function throwDart(state, dartInput, checkoutMode = state.checkoutMode) {
  if (state.status === 'FINISHED' || state.isFinished) return state;
  if (!['DOUBLE_OUT', 'STRAIGHT_OUT'].includes(checkoutMode)) {
    throw new RangeError('Nieobsługiwany tryb zamknięcia lega.');
  }
  const dart = parseDart(dartInput);
  const throws = [...state.throws, dart.token];

  if (state.players.length === 0) {
    const remaining = state.remainingScore - dart.points;
    const bust =
      remaining < 0 ||
      (checkoutMode === 'DOUBLE_OUT' &&
        (remaining === 1 || (remaining === 0 && !dart.isDouble)));
    const finished = !bust && remaining === 0;
    return {
      ...state,
      checkoutMode,
      throws,
      remainingScore: bust ? state.remainingScore : remaining,
      status: finished ? 'FINISHED' : bust ? 'BUST' : 'ACTIVE',
      isBust: bust,
      isFinished: finished,
      lastEvent: finished
        ? {
            type: 'CHECKOUT',
            message: 'Leg zakończony checkoutem.',
            checkoutPoints: state.remainingScore,
          }
        : bust
          ? { type: 'BUST', message: 'Fura — kolejka przechodzi na rywala.' }
          : null,
    };
  }

  const players = state.players.map((player) => ({
    ...player,
    turns: player.turns.map((turn) => ({ ...turn, darts: [...turn.darts] })),
  }));
  const player = players[state.currentPlayerIndex];
  if (!player.isTurnActive) {
    player.turns.push({ pointsScored: 0, dartsCount: 0, darts: [] });
    player.isTurnActive = true;
    player.turnStartScore = player.score;
  }

  const remainingBefore = player.score;
  const remaining = remainingBefore - dart.points;
  const bust =
    remaining < 0 ||
    (checkoutMode === 'DOUBLE_OUT' &&
      (remaining === 1 || (remaining === 0 && !dart.isDouble)));
  player.dartsThrown += 1;
  player.dartsInTurn += 1;
  const turn = player.turns[player.turns.length - 1];
  turn.dartsCount += 1;
  turn.darts.push(dart.token);
  turn.pointsScored += dart.points;
  const dartLog = [
    ...state.dartLog,
    {
      playerId: player.id,
      notation: dart.token,
      points: dart.points,
      isDouble: Boolean(dart.isDouble),
      isTriple: Boolean(dart.isTriple),
      remainingBefore,
      remainingAfter: bust ? player.turnStartScore : remaining,
      bust,
    },
  ];

  if (bust) {
    player.score = player.turnStartScore;
    player.remainingScore = player.score;
    player.dartsInTurn = 0;
    player.isTurnActive = false;
    turn.pointsScored = 0;
    const currentPlayerIndex = (state.currentPlayerIndex + 1) % players.length;
    players[currentPlayerIndex].turnStartScore =
      players[currentPlayerIndex].score;
    return {
      ...state,
      checkoutMode,
      players,
      currentPlayerIndex,
      remainingScore: players[currentPlayerIndex].score,
      status: 'BUST',
      isBust: true,
      throws,
      dartLog,
      lastEvent: { type: 'BUST', message: 'Fura — kolejka przechodzi na rywala.' },
    };
  }

  player.score = remaining;
  player.remainingScore = remaining;
  if (remaining === 0) {
    player.legsWon += 1;
    return {
      ...state,
      checkoutMode,
      players,
      remainingScore: 0,
      status: 'FINISHED',
      isFinished: true,
      isBust: false,
      winnerIndex: state.currentPlayerIndex,
      throws,
      dartLog,
      lastEvent: {
        type: 'CHECKOUT',
        message: `${player.name} zamyka lega!`,
        checkoutPoints: player.turnStartScore,
      },
    };
  }

  let currentPlayerIndex = state.currentPlayerIndex;
  if (player.dartsInTurn === 3) {
    player.dartsInTurn = 0;
    player.isTurnActive = false;
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    players[currentPlayerIndex].turnStartScore =
      players[currentPlayerIndex].score;
  }
  return {
    ...state,
    checkoutMode,
    players,
    currentPlayerIndex,
    remainingScore: players[currentPlayerIndex].score,
    status: 'ACTIVE',
    isBust: false,
    throws,
    dartLog,
    lastEvent: null,
  };
}

export function undoLastDart(state) {
  if (state.throws.length === 0) return state;
  const players = state.initialPlayers.map((player) => ({ ...player }));
  if (state.status === 'FINISHED' && state.winnerIndex != null) {
    players[state.winnerIndex].legsWon -= 1;
  }
  let restored = createLegState({
    startingScore: state.startingScore,
    checkoutMode: state.checkoutMode,
    players,
    startingPlayerIndex: state.startingPlayerIndex,
  });
  for (const token of state.throws.slice(0, -1)) {
    restored = throwDart(restored, token, state.checkoutMode);
  }
  return restored;
}

export function getPlayerAverage(playerOrTurns) {
  const turns = Array.isArray(playerOrTurns)
    ? playerOrTurns
    : playerOrTurns?.turns || [];
  const points = turns.reduce(
    (total, turn) => total + (Number(turn.pointsScored) || 0),
    0,
  );
  const darts = turns.reduce(
    (total, turn) => total + (Number(turn.dartsCount) || 0),
    0,
  );
  return darts ? (points / darts) * 3 : 0;
}

export function getCheckoutHint(remaining, dartsLeft = 3, checkoutMode = 'DOUBLE_OUT') {
  if (
    !Number.isInteger(remaining) ||
    remaining < 1 ||
    remaining > 170 ||
    !Number.isInteger(dartsLeft) ||
    dartsLeft < 1 ||
    dartsLeft > 3
  ) {
    return null;
  }

  function search(score, count) {
    for (const dart of DARTS) {
      if (dart.points > score) continue;
      if (count === 1) {
        const validFinish =
          score === dart.points &&
          (checkoutMode === 'STRAIGHT_OUT' || dart.isDouble);
        if (validFinish) return [dart.token];
      } else if (dart.points < score) {
        const rest = search(score - dart.points, count - 1);
        if (rest) return [dart.token, ...rest];
      }
    }
    return null;
  }

  const result = search(remaining, dartsLeft);
  return result ? result.join(' → ') : null;
}

export const getCheckoutSuggestion = getCheckoutHint;

export function evaluateTurn(
  currentRemaining,
  scored,
  checkoutMode = 'DOUBLE_OUT',
) {
  if (scored < 0 || scored > 180) {
    return { valid: false, newRemaining: currentRemaining, isBust: false, isCheckout: false };
  }
  const next = currentRemaining - scored;
  const isBust =
    next < 0 || (checkoutMode === 'DOUBLE_OUT' && next === 1);
  if (isBust) {
    return { valid: true, newRemaining: currentRemaining, isBust: true, isCheckout: false };
  }
  if (next === 0) {
    return {
      valid: true,
      newRemaining: 0,
      isBust: false,
      isCheckout: true,
    };
  }
  return {
    valid: true,
    newRemaining: next,
    isBust: false,
    isCheckout: false,
  };
}

export const CHECKOUT_TABLE = Object.fromEntries(
  Array.from({ length: 169 }, (_, index) => index + 2).map((score) => [
    score,
    getCheckoutHint(score),
  ]),
);
