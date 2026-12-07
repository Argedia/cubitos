// Protocol c1 freezes the base game: eight colors, card codes 0–6.
// Protocol c2 adds Fowl Play: the same eight colors (codes 0–8; 7 and 8 are
// expansion cards) followed by pink and aqua (codes 0–6).
// Underscores represent unfinished slots. Never reorder colors or codes:
// it would break saved links.
export const COLORS = [
  { id: "red", name: "Rojo", color: "#b94243" },
  { id: "orange", name: "Naranja", color: "#c96c2d" },
  { id: "yellow", name: "Amarillo", color: "#a77e13" },
  { id: "green", name: "Verde", color: "#3e8554" },
  { id: "blue", name: "Azul", color: "#326da5" },
  { id: "purple", name: "Morado", color: "#8060a9" },
  { id: "brown", name: "Café", color: "#846c42" },
  { id: "white", name: "Blanco", color: "#718081" },
  { id: "pink", name: "Rosa", color: "#b84a86" },
  { id: "aqua", name: "Turquesa", color: "#1f8a8f" },
];
export const EDITIONS = {
  base: { protocol: "c1", size: 8, pattern: /^#c1=([0-6_]{8})$/ },
  fowl: { protocol: "c2", size: 10, pattern: /^#c2=([0-8_]{8}[0-6_]{2})$/ },
};
export const editionOf = (selection) =>
  selection.length === EDITIONS.fowl.size ? "fowl" : "base";
export const colorsFor = (selection) => COLORS.slice(0, selection.length);
export const emptySelection = (edition = "base") =>
  Array(EDITIONS[edition].size).fill(null);
// Base games only offer the original 56 cards; Fowl Play offers all of them.
export const cardsForEdition = (cards, edition) =>
  edition === "fowl" ? cards : cards.filter((card) => !card.expansion);

const maxCode = (edition, index) =>
  edition === "base" ? 6 : index < EDITIONS.base.size ? 8 : 6;
const validCode = (code, index, edition) =>
  Number.isInteger(code) && code >= 0 && code <= maxCode(edition, index);

function checkSelection(selection) {
  if (
    !Array.isArray(selection) ||
    !Object.values(EDITIONS).some(({ size }) => size === selection.length)
  )
    throw new Error("La selección debe tener una carta válida por color.");
  const edition = editionOf(selection);
  if (
    selection.some(
      (code, index) => code !== null && !validCode(code, index, edition),
    )
  )
    throw new Error("La selección debe tener una carta válida por color.");
  return edition;
}

export function isComplete(selection) {
  try {
    const edition = checkSelection(selection);
    return selection.every((code, index) => validCode(code, index, edition));
  } catch {
    return false;
  }
}

export function encodeSelection(selection) {
  const edition = checkSelection(selection);
  return `#${EDITIONS[edition].protocol}=${selection.map((code) => (code === null ? "_" : code)).join("")}`;
}

export function decodeSelection(hash) {
  if (!hash) return emptySelection();
  const match = Object.values(EDITIONS)
    .map(({ pattern }) => hash.match(pattern))
    .find(Boolean);
  if (!match)
    throw new Error("Este enlace no contiene una selección válida de Cubitos.");
  return match[1]
    .split("")
    .map((code) => (code === "_" ? null : Number(code)));
}

export function chooseCard(selection, colorId, code) {
  const index = COLORS.findIndex((color) => color.id === colorId);
  if (index < 0 || index >= selection.length)
    throw new Error("Color desconocido.");
  const next = [...selection];
  next[index] = code;
  encodeSelection(next);
  return next;
}

export function selectedCards(selection, cards) {
  return colorsFor(selection).map((color, index) =>
    selection[index] === null
      ? null
      : cards.find(
          (card) => card.color === color.id && card.code === selection[index],
        ),
  );
}

export function shareUrl(base, selection) {
  if (!isComplete(selection))
    throw new Error(
      `Elige las ${selection.length} cartas antes de compartir.`,
    );
  const url = new URL(base);
  url.hash = encodeSelection(selection);
  return url.href;
}

export const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
