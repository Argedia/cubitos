import { test } from "node:test";
import assert from "node:assert/strict";
import { PRESETS, readSetup } from "../src/presets.js";
import { readFileSync } from "node:fs";
import {
  decodeSelection,
  isComplete,
  selectedCards,
} from "../src/selection.js";
const read = (file) =>
  JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url)));
const cards = [...read("cards.json"), ...read("fowl-play-cards.json")];
test("the seven Champion Tours use each of the 56 cards exactly once", () => {
  assert.equal(PRESETS.length, 15);
  for (let color = 0; color < 8; color++)
    assert.deepEqual(
      PRESETS.slice(0, 7)
        .map((p) => p.codes[color])
        .sort(),
      [0, 1, 2, 3, 4, 5, 6],
    );
});
test("Victory Tours match page 3 of the Fowl Play rulebook", () => {
  const names = (id) =>
    selectedCards(PRESETS.find((p) => p.id === id).codes, cards)
      .map((c) => c.name)
      .sort();
  const expected = {
    "cult-of-the-new": ["Scrappy Cat", "Smart Pup", "Take That!", "PiNOWple", "Water Lover", "This is a Beaver", "Scrappy Dino", "Mucheesem", "Shama-Llama-Ding-Dong", "The Honorable Feathers McDoo"],
    "do-it-now": ["Cat Now!", "Mr. Dog", "Mr. Soldier", "PiNOWple", "Much Munch", "Pinch Eater", "Cubasaurus", "Intoxicated Cheese", "Chilly McChillster", "Justice Flappy Pants"],
    "flying-high": ["Schmutz", "Dr. Livingstone", "MINE! MINE!", "Rock On", "Count Flapula", "Batter Beaver", "Big Dinosaur", "Bad Cheese", "Mo' Llama", "The Honorable Birdy McBirdface"],
    whatevs: ["Broken Cow", "Fluffy", "Crabby", "Benjamin the Pineapple", "Vant to Roll Zee Dice?", "The Babe", "Scrappy Dino", "Reckless Cheese", "Undercover Fish", "Decision Pigeon"],
    "grand-birdy-cup-off": ["Fat Cat", "Dapper Doggie", "Champion", "Piña Cubelada", "Fowl Being", "One-Two-Munch", "Wikiwiki Dinosaur", "Ledercheesen", "Mo' Llama", "The Honorable Pigeoty-Wigeoty"],
  };
  for (const [id, list] of Object.entries(expected))
    assert.deepEqual(names(id), [...list].sort(), id);
});
test("all preset links restore their cards and metadata", () => {
  for (const preset of PRESETS) {
    assert.ok(isComplete(preset.codes));
    const restored = readSetup(`#p1=${preset.id}`, decodeSelection);
    assert.equal(restored.mode, "preset");
    assert.deepEqual(restored.selection, preset.codes);
    assert.equal(restored.preset.name, preset.name);
  }
});
test("start, custom, legacy links and invalid preset links remain distinct", () => {
  assert.equal(readSetup("", decodeSelection).mode, "start");
  assert.equal(readSetup("#c1=________", decodeSelection).mode, "custom");
  assert.equal(readSetup("#c1=00000000", decodeSelection).mode, "custom");
  assert.throws(() => readSetup("#p1=missing", decodeSelection));
});
