import { minimumRankedGames } from '../../casual/onepiece/country-rules.mjs';

const emptyRecord = { wins: 0, draws: 0, losses: 0 };

export function rankingStatus(countries, picks) {
  if (!countries?.[0] || !countries[1]) return 'no-country';
  if (countries[0] === countries[1]) return 'same-country';
  if (picks.includes(null)) return 'incomplete';
  return 'counted';
}

export function recordCountryMatch(standings, countries, winner) {
  const winningCountry = countries[winner];
  const losingCountry = countries[1 - winner];
  const winningRecord = standings?.[winningCountry] ?? emptyRecord;
  const losingRecord = standings?.[losingCountry] ?? emptyRecord;
  return {
    ...standings,
    [winningCountry]: { ...winningRecord, wins: winningRecord.wins + 1 },
    [losingCountry]: { ...losingRecord, losses: losingRecord.losses + 1 },
  };
}

export function countryLeaderboard(standings) {
  const rows = Object.entries(standings ?? {}).map(([country, { wins, draws, losses }]) => {
    const games = wins + draws + losses;
    // Start each country with the weight of ten draws to reduce small-sample swings.
    const score = games >= minimumRankedGames ? Math.round(1000 * (wins + draws / 2 + 5) / (games + 10)) / 10 : null;
    return { country, wins, draws, losses, games, score };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)
    || b.games - a.games || a.country.localeCompare(b.country));

  let rank = null;
  let previousScore = null;
  return rows.map((row, index) => {
    if (row.score !== previousScore) rank = row.score === null ? null : index + 1;
    previousScore = row.score;
    return { ...row, rank };
  });
}
