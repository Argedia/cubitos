import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  COLORS,
  emptySelection,
  encodeSelection,
  decodeSelection,
  chooseCard,
  selectedCards,
  shareUrl,
  isComplete,
  cardsForEdition,
} from "../src/selection.js";
const read = (file) =>
  JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url)));
const cards = read("cards.json");
const fowlCards = read("fowl-play-cards.json");
const allCards = [...cards, ...fowlCards];
const BASE_COLORS = COLORS.slice(0, 8);
const codesOf = (list, color) =>
  list
    .filter((c) => c.color === color.id)
    .map((c) => c.code)
    .sort();
test("56 cards have unique, complete color codes", () => {
  assert.equal(cards.length, 56);
  assert.equal(new Set(cards.map((c) => c.id)).size, 56);
  for (const color of BASE_COLORS)
    assert.deepEqual(codesOf(cards, color), [0, 1, 2, 3, 4, 5, 6]);
});
test("Fowl Play adds two cards per base color and seven pink and aqua cards", () => {
  assert.equal(fowlCards.length, 30);
  assert.equal(new Set(allCards.map((c) => c.id)).size, 86);
  assert.ok(fowlCards.every((c) => c.expansion === "fowl-play"));
  for (const color of BASE_COLORS)
    assert.deepEqual(codesOf(fowlCards, color), [7, 8]);
  for (const color of COLORS.slice(8))
    assert.deepEqual(codesOf(fowlCards, color), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(cardsForEdition(allCards, "base").length, 56);
  assert.equal(cardsForEdition(allCards, "fowl").length, 86);
});
test("Fowl Play selections use ten colors and survive c2 links", () => {
  const empty = emptySelection("fowl");
  assert.equal(empty.length, 10);
  assert.equal(encodeSelection(empty), "#c2=__________");
  const selection = [8, 7, 0, 1, 2, 3, 4, 5, 6, 6];
  assert.ok(isComplete(selection));
  const hash = new URL(shareUrl("https://example.com/", selection)).hash;
  assert.equal(hash, "#c2=8701234566");
  assert.deepEqual(decodeSelection(hash), selection);
  assert.deepEqual(
    selectedCards(selection, allCards).map((c) => c.color),
    COLORS.map((c) => c.id),
  );
  assert.throws(() => chooseCard(selection, "pink", 7));
  assert.deepEqual(chooseCard(selection, "aqua", 0).slice(8), [6, 0]);
  for (const hash of ["#c2=0000000000_", "#c2=0000000070", "#c2=00000000"])
    assert.throws(() => decodeSelection(hash));
});
test("all choices survive URL serialization, including incomplete selections", () => {
  for (let code = 0; code < 7; code++) {
    const selection = COLORS.map((_, i) => (i + code) % 7);
    assert.deepEqual(
      decodeSelection(
        new URL(shareUrl("https://example.com/cubitos/", selection)).hash,
      ),
      selection,
    );
  }
  assert.deepEqual(
    decodeSelection(encodeSelection(emptySelection())),
    emptySelection(),
  );
  assert.throws(() => shareUrl("https://example.com", emptySelection()));
});
test("malformed and unknown-version links fail explicitly", () => {
  for (const hash of [
    "#c2=00000000",
    "#c1=00000007",
    "#c1=0000000000",
    "#c1=000",
    "#c1=000000000",
    "#c1=<script>",
  ])
    assert.throws(() => decodeSelection(hash));
});
test("changing one color preserves the other seven and original state", () => {
  const original = Array(8).fill(0);
  const next = chooseCard(original, "purple", 6);
  assert.equal(encodeSelection(next), "#c1=00000600");
  assert.deepEqual(original, Array(8).fill(0));
  assert.throws(() => chooseCard(original, "unknown", 0));
  assert.throws(() => chooseCard(original, "red", 7));
  assert.throws(() => chooseCard(original, "pink", 0));
});
test("first game matches page 6 of the supplied rulebook", () => {
  assert.deepEqual(
    selectedCards(Array(8).fill(0), cards).map((c) => c.name),
    [
      "Mr. Soldier",
      "Dugout",
      "Reckless Cheese",
      "Rock On",
      "Bob",
      "Rollosaurus",
      "Rich Dog",
      "Smelly Cat",
    ],
  );
});
