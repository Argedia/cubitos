import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAVED_KEY,
  NAME_LIMIT,
  loadSaved,
  saveGame,
  removeSaved,
  findSaved,
  savedEdition,
} from "../src/saved.js";

const memory = (initial = {}) => {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
};

test("saved games keep complete links with their track, newest first", () => {
  const storage = memory();
  saveGame(storage, "  Noche   de viernes ", "#c1=01234560&t=nothing-goes-right");
  saveGame(storage, "Aves", "#c2=0123456701&t=island-hopper");
  const games = loadSaved(storage);
  assert.deepEqual(
    games.map((game) => game.name),
    ["Aves", "Noche de viernes"],
  );
  assert.equal(savedEdition(games[0].hash), "fowl");
  assert.equal(savedEdition(games[1].hash), "base");
});

test("saving the same game again renames it instead of duplicating", () => {
  const storage = memory();
  saveGame(storage, "Uno", "#c1=00000000");
  saveGame(storage, "Otro", "#c1=11111111");
  saveGame(storage, "Renombrada", "#c1=00000000");
  const games = loadSaved(storage);
  assert.equal(games.length, 2);
  assert.equal(findSaved(games, "#c1=00000000").name, "Renombrada");
  assert.equal(findSaved(games, "#c1=99999999"), null);
});

test("removing a saved game leaves the others", () => {
  const storage = memory();
  saveGame(storage, "Uno", "#c1=00000000");
  saveGame(storage, "Dos", "#c1=11111111");
  removeSaved(storage, "#c1=00000000");
  assert.deepEqual(
    loadSaved(storage).map((game) => game.name),
    ["Dos"],
  );
});

test("only named, complete and valid games can be saved", () => {
  const storage = memory();
  assert.throws(() => saveGame(storage, "   ", "#c1=00000000"), /nombre/);
  assert.throws(() => saveGame(storage, "A", "#c1=0000000_"), /todas las cartas/);
  assert.throws(() => saveGame(storage, "A", "#c1=00000000&t=island-hopper"));
  assert.throws(() => saveGame(storage, "A", "#p1=race-1"));
  saveGame(storage, "x".repeat(80), "#c1=00000000");
  assert.equal(loadSaved(storage)[0].name.length, NAME_LIMIT);
});

test("damaged storage is ignored instead of breaking the menu", () => {
  assert.deepEqual(loadSaved(memory({ [SAVED_KEY]: "{oops" })), []);
  assert.deepEqual(loadSaved(memory({ [SAVED_KEY]: '{"a":1}' })), []);
  const mixed = JSON.stringify([
    { name: "Buena", hash: "#c1=00000000" },
    { name: "Rota", hash: "#c1=zzz" },
    { hash: "#c1=11111111" },
    null,
  ]);
  assert.deepEqual(
    loadSaved(memory({ [SAVED_KEY]: mixed })).map((game) => game.name),
    ["Buena"],
  );
});

test("blocked storage explains that the link still works", () => {
  const blocked = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.throws(() => saveGame(blocked, "A", "#c1=00000000"), /enlace/);
});
