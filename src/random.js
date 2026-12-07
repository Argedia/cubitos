// Random custom games that follow "Create Your Own" (base rulebook, p. 8):
// "a reasonably balanced distribution of costs (e.g. include at least 2 or 3
// ability cards that cost 5 or less)" and "at least 1 ability card that lets
// you lose dice or draw extra dice".
//
// The cost advice needs no filter: every green, brown and white card (and
// every aqua card) costs 5 or less, so any game already has at least 3 cheap
// cards. Only the dice tip is enforced; tests guard the cost guarantee.
import { COLORS, EDITIONS, cardsForEdition } from "./selection.js";

export const CHEAP_COST = 5;
export const MIN_CHEAP = 3;

// Cards that let you remove dice of your choice, or bring more dice out of
// the Draw Zone (extra rolls, draw-limit exceptions, hand tokens).
// Not counted:
// - losing only this die (most brown cards, Keep On Rollin'), or a red die as
//   the cost of comparing swords (Mr. Soldier, Supah General, MINE! MINE!);
// - gaining dice, even straight into the Roll Zone (Fluffy, Nom Nom, Broken
//   Cow, Cubasaurus, Pink Undead): they add dice, they are not drawn;
// - rerolling dice already out of the Draw Zone (Chilly McChillster, Rock On,
//   Up to 11, Benjamin the Pineapple, Pineapple Rocks);
// - gaining a fan (Captain Bark, Llama-Rama): it only sometimes lands on a
//   hand token;
// - discarding hand tokens (Scrappy Cat, Scrappy Dino): it lowers your draw.
// Every suggested set in both manuals includes at least one of these cards.
export const DICE_CONTROL = new Set([
  // Lose dice
  "batter-beaver",
  "reliever-beaver",
  "benchwarmer",
  "cheese-boy",
  "champion",
  "crabby",
  "count-flapula",
  // Draw or roll extra dice
  "dugout",
  "fast-cat",
  "muggles",
  "ledercheesen",
  "stinky-cheese",
  "punch-guy",
  "stogie",
  "punk-fruit",
  "jaques-couteau",
  "rolling-stoned",
  "one-two-munch",
  "this-is-a-beaver",
  "smart-pup",
  "much-munch",
  "fowl-being",
  "justice-flappy-pants",
  "take-that",
  "mucheesem",
]);

export function meetsManualTips(cards) {
  return cards.some((card) => DICE_CONTROL.has(card.id));
}

// Fills the empty colors of `current` (all of them when it is empty or
// complete) so the whole set follows the manual. Picks already made are kept.
export function randomSelection(
  allCards,
  edition,
  random = Math.random,
  current = Array(EDITIONS[edition].size).fill(null),
) {
  const pool = cardsForEdition(allCards, edition);
  const redrawAll = current.every((code) => code !== null);
  const options = COLORS.slice(0, EDITIONS[edition].size).map((color, index) =>
    pool.filter(
      (card) =>
        card.color === color.id &&
        (redrawAll || current[index] === null || card.code === current[index]),
    ),
  );
  // Most draws already qualify; retrying keeps each valid set equally likely.
  for (let attempt = 0; attempt < 1000; attempt++) {
    const picks = options.map(
      (cards) => cards[Math.floor(random() * cards.length)],
    );
    if (meetsManualTips(picks)) return picks.map((card) => card.code);
  }
  throw new Error(
    redrawAll
      ? "No se pudo sortear una selección que siga las recomendaciones del manual."
      : "Con las cartas ya elegidas no se puede seguir las recomendaciones del manual: falta una carta que permita perder dados o robar más dados. Cambia alguna carta o vacía la selección.",
  );
}
