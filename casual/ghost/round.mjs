// The draw pile is the opponent's hand. The two red aces form the only pair.
export const JOKER = 'joker';
export const randomSide = () => Math.random() < .5 ? 0 : 1;

function shuffled(ace, jokerSide) {
  return jokerSide === 0 ? [JOKER, ace] : [ace, JOKER];
}

export function deal(jokerSide = randomSide()) {
  return { player: ['heart'], cpu: shuffled('diamond', jokerSide), turn: 'player', draws: 0 };
}

export function draw(state, side, jokerSide = randomSide()) {
  if (state.winner || ![0, 1].includes(side)) throw new Error('Invalid draw');
  const actor = state.turn;
  const other = actor === 'player' ? 'cpu' : 'player';
  const card = state[other][side];
  const next = {
    [other]: [state[other][1 - side]],
    draws: state.draws + 1,
    drawn: card,
  };
  if (card === JOKER) {
    return { ...next, [actor]: shuffled(state[actor][0], jokerSide), turn: other };
  }
  return { ...next, [actor]: [], winner: actor };
}
