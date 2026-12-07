// Racetracks: two double-sided boards in the base game (rulebook p. 8) and one
// in Fowl Play (Fowl Play p. 1). Ids appear in links: never rename them.
export const TRACKS = [
  { id: "nothing-goes-right", name: "Nothing Goes Right", edition: "base" },
  { id: "ahead-of-the-curve", name: "Ahead of the Curve", edition: "base" },
  { id: "testing-the-waters", name: "Testing the Waters", edition: "base" },
  {
    id: "still-waters-run-deep",
    name: "Still Waters Run Deep",
    edition: "base",
  },
  { id: "pits-and-perils", name: "Pits and Perils", edition: "fowl" },
  { id: "island-hopper", name: "Island Hopper", edition: "fowl" },
];

// Fowl Play games can race on any board; base games only on base boards.
export const tracksFor = (edition) =>
  edition === "fowl" ? TRACKS : TRACKS.filter((t) => t.edition === "base");

// A custom link may carry its track after the cards: "#c1=00000000&t=<id>".
const TRACK_PARAM = "&t=";

export function splitTrack(hash) {
  const index = hash.indexOf(TRACK_PARAM);
  return index < 0
    ? { setup: hash, trackId: null }
    : {
        setup: hash.slice(0, index),
        trackId: hash.slice(index + TRACK_PARAM.length),
      };
}

export function findTrack(trackId, edition) {
  if (trackId === null) return null;
  const track = tracksFor(edition).find((t) => t.id === trackId);
  if (!track) throw new Error("Este enlace no contiene una pista válida.");
  return track;
}

export const withTrack = (hash, track) =>
  track ? `${hash}${TRACK_PARAM}${track.id}` : hash;

export function randomTrack(edition, random = Math.random) {
  const options = tracksFor(edition);
  return options[Math.floor(random() * options.length)];
}
