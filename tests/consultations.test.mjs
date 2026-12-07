import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summaryWithIcons } from "../src/views.js";
const read = (file) =>
  JSON.parse(
    readFileSync(new URL("../src/data/" + file, import.meta.url), "utf8"),
  );
const cards = [...read("cards.json"), ...read("fowl-play-cards.json")];
const consultations = read("consultations.json");
test("every selectable card has a complete consultation with traceable primary and secondary sources", () => {
  assert.deepEqual(
    Object.keys(consultations).sort(),
    cards.map((c) => c.id).sort(),
  );
  for (const card of cards) {
    const entry = consultations[card.id];
    if (card.expansion) {
      // No supplied translation: our own text, checked against Fowl Play.
      assert.equal(entry.translationPage, null);
      assert.ok(Array.isArray(entry.fowlPlayPages));
      assert.ok(entry.rulebookPages.length);
      assert.ok(card.originalText.trim());
    } else {
      assert.equal(entry.translationPage, card.sourcePage);
      assert.ok(entry.rulebookPages.some((p) => p >= 14 && p <= 17));
    }
    assert.ok(entry.sections.length);
    for (const section of entry.sections) {
      assert.ok(section.title && section.paragraphs.length);
      for (const paragraph of section.paragraphs) {
        assert.ok(paragraph.trim());
        assert.ok(
          !summaryWithIcons(paragraph, card.color).includes("undefined"),
        );
      }
    }
  }
});
test("integrated rules preserve consequential manual clarifications", () => {
  const text = (id) =>
    consultations[id].sections.flatMap((s) => s.paragraphs).join(" ");
  assert.match(text("the-big-cheese"), /5 fans.*2 movimientos/);
  assert.match(text("the-big-cheese"), /No sumes las dos opciones/);
  assert.match(text("bob"), /incluida el agua/);
  assert.match(text("the-cheese-stands-alone"), /misma tirada.*solo una vez/);
  assert.match(text("pronto-bronto"), /ronda de desempate.*no tiene efecto/);
  assert.match(text("cubasaurus"), /dos devoluciones distintas/);
  assert.match(text("captain-bark"), /fichas de mano.*no sus créditos/);
  assert.match(text("shimmy-shimmy-dino"), /verdes no cuentan/);
  assert.match(text("mine-mine"), /cara vacía, no ganas nada.*tampoco pierdes/);
  assert.match(text("take-that"), /cualquiera de sus zonas/);
  assert.match(text("count-flapula"), /no cuenta para el límite de 2 compras/);
  assert.match(text("decision-pigeon"), /No puedes usarlo para cruzar/);
  assert.match(text("intoxicated-cheese"), /amarillo de este dado cuenta/);
  assert.match(text("mo-llama"), /4 o más símbolos no ganas nada/);
  assert.match(text("fluffy"), /no lo pierdes/);
  assert.match(text("water-lover"), /no ganas los 2 créditos/);
  for (const id of ["much-munch", "nom-nom", "count-flapula", "pink-undead"])
    assert.match(text(id), /pierde 1 movimiento|perder 1 movimiento/);
});
