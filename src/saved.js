// Custom games saved in this browser. Each entry keeps the game's own link
// (cards and track), so loading a saved game is the same as opening its link.
// Storage is injected so tests can use a plain object instead of localStorage.
import { decodeSelection, editionOf, isComplete } from "./selection.js";
import { splitTrack, findTrack } from "./tracks.js";

export const SAVED_KEY = "cubitos-saved-games";
export const NAME_LIMIT = 40;

// Returns the game's edition, or null when the link is not a complete game.
export function savedEdition(hash) {
  try {
    const { setup, trackId } = splitTrack(hash);
    const selection = decodeSelection(setup);
    if (!isComplete(selection)) return null;
    const edition = editionOf(selection);
    findTrack(trackId, edition);
    return edition;
  } catch {
    return null;
  }
}

export function loadSaved(storage) {
  try {
    const games = JSON.parse(storage.getItem(SAVED_KEY) || "[]");
    if (!Array.isArray(games)) return [];
    return games.filter(
      (game) =>
        typeof game?.name === "string" &&
        typeof game.hash === "string" &&
        savedEdition(game.hash),
    );
  } catch {
    return [];
  }
}

function store(storage, games) {
  try {
    storage.setItem(SAVED_KEY, JSON.stringify(games));
  } catch {
    throw new Error(
      "Este navegador no permite guardar partidas. Guarda el enlace en su lugar.",
    );
  }
  return games;
}

// Saving the same game again only renames it; newest games come first.
export function saveGame(storage, name, hash) {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, NAME_LIMIT);
  if (!clean) throw new Error("Escribe un nombre para la partida.");
  if (!savedEdition(hash))
    throw new Error("Elige todas las cartas antes de guardar la partida.");
  const others = loadSaved(storage).filter((game) => game.hash !== hash);
  return store(storage, [{ name: clean, hash }, ...others]);
}

export function removeSaved(storage, hash) {
  return store(
    storage,
    loadSaved(storage).filter((game) => game.hash !== hash),
  );
}

export const findSaved = (games, hash) =>
  games.find((game) => game.hash === hash) || null;
