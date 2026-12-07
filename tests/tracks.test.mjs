import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TRACKS,
  tracksFor,
  splitTrack,
  findTrack,
  withTrack,
  randomTrack,
} from "../src/tracks.js";

test("base games use the four base tracks; Fowl Play adds its two", () => {
  assert.equal(tracksFor("base").length, 4);
  assert.equal(tracksFor("fowl").length, 6);
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length);
});

test("a custom link carries its track after the cards", () => {
  const track = findTrack("island-hopper", "fowl");
  const hash = withTrack("#c2=0000000000", track);
  assert.equal(hash, "#c2=0000000000&t=island-hopper");
  assert.deepEqual(splitTrack(hash), {
    setup: "#c2=0000000000",
    trackId: "island-hopper",
  });
  assert.deepEqual(splitTrack("#c1=00000000"), {
    setup: "#c1=00000000",
    trackId: null,
  });
  assert.equal(withTrack("#c1=00000000", null), "#c1=00000000");
  assert.equal(findTrack(null, "base"), null);
  assert.throws(() => findTrack("island-hopper", "base"), /pista válida/);
  assert.throws(() => findTrack("<script>", "fowl"), /pista válida/);
});

test("random tracks stay within the edition", () => {
  for (let i = 0; i < 4; i++)
    assert.equal(randomTrack("base", () => i / 4).edition, "base");
  assert.equal(randomTrack("fowl", () => 0.99).id, "island-hopper");
});
