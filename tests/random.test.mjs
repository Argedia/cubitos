import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  randomSelection,
  meetsManualTips,
  DICE_CONTROL,
  CHEAP_COST,
  MIN_CHEAP,
} from "../src/random.js";
import {
  COLORS,
  EDITIONS,
  isComplete,
  selectedCards,
  cardsForEdition,
} from "../src/selection.js";
import { PRESETS } from "../src/presets.js";
const read = (file) =>
  JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url)));
const cards = [...read("cards.json"), ...read("fowl-play-cards.json")];

// Small deterministic generator so failures are reproducible.
const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

test("every card counted as losing or drawing dice exists", () => {
  const ids = new Set(cards.map((card) => card.id));
  for (const id of DICE_CONTROL) assert.ok(ids.has(id), id);
});

test("every suggested set in the manuals follows the dice tip", () => {
  for (const preset of PRESETS)
    assert.ok(
      meetsManualTips(selectedCards(preset.codes, cards)),
      preset.id,
    );
});

test("any possible game already follows the manual's cost advice", () => {
  // If this fails, the card list changed and random games need a cost filter.
  for (const edition of ["base", "fowl"]) {
    const pool = cardsForEdition(cards, edition);
    const alwaysCheap = COLORS.slice(0, EDITIONS[edition].size).filter(
      (color) =>
        pool
          .filter((card) => card.color === color.id)
          .every((card) => card.cost <= CHEAP_COST),
    );
    assert.ok(alwaysCheap.length >= MIN_CHEAP, edition);
  }
});

test("random games always include a card that loses or draws dice", () => {
  for (const edition of ["base", "fowl"]) {
    const random = seeded(edition.length);
    for (let run = 0; run < 300; run++) {
      const selection = randomSelection(cards, edition, random);
      assert.equal(selection.length, EDITIONS[edition].size);
      assert.ok(isComplete(selection));
      const picked = selectedCards(selection, cards);
      assert.ok(meetsManualTips(picked));
      if (edition === "base")
        assert.ok(picked.every((card) => !card.expansion));
    }
  }
});

test("gives up with a clear error when no draw can follow the tips", () => {
  const plain = cards.map((card) => ({ ...card, id: `plain-${card.id}` }));
  assert.throws(
    () => randomSelection(plain, "base", seeded(1)),
    /recomendaciones del manual/,
  );
});

test("random fill keeps the cards already chosen", () => {
  const random = seeded(7);
  const current = [3, null, null, 0, null, null, 2, null];
  for (let run = 0; run < 100; run++) {
    const selection = randomSelection(cards, "base", random, current);
    assert.ok(isComplete(selection));
    assert.equal(selection[0], 3);
    assert.equal(selection[3], 0);
    assert.equal(selection[6], 2);
    assert.ok(meetsManualTips(selectedCards(selection, cards)));
  }
});

test("random fill explains when the chosen cards block the tip", () => {
  // No card here loses or draws dice, and no purple card does either.
  const current = [0, 4, 0, 0, 0, null, 0, 0];
  assert.throws(
    () => randomSelection(cards, "base", seeded(3), current),
    /Cambia alguna carta/,
  );
});
