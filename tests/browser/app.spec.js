import { test, expect } from "@playwright/test";
test("select, share in a fresh browser, read full text and restore history", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.locator(".card-slot")).toHaveCount(0);
  await expect(page.locator('[data-action="preset"]')).toHaveCount(10);
  await page.locator('[data-preset="race-1"]').click();
  await expect(page).toHaveURL(/#p1=race-1$/);
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);
  await expect(page.locator('[data-action="customize"]')).toHaveCount(0);
  await page.goto("/#c1=00000000");
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);
  await page.goto("/#c1=_0000000");
  await page
    .getByRole("button", { name: "Elegir carta rojo", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Punch");
  await page.locator('[data-action="select"]').click();
  await expect(page).toHaveURL(/#c1=10000000$/);
  await expect(
    page.getByRole("button", { name: "Cambiar carta rojo", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Empezar partida" }).click();
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);
  await expect(page.locator('[data-action="lock"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Compartir selección" }).click();
  const link = await page.locator("#share-link").inputValue();
  const context = await browser.newContext();
  const recipient = await context.newPage();
  await recipient.goto(link);
  await expect(recipient.locator(".card-slot.chosen")).toHaveCount(8);
  await recipient
    .getByRole("button", {
      name: "Ver regla completa de Punch Guy",
      exact: true,
    })
    .click();
  await expect(recipient.locator(".full-rule")).toBeVisible();
  await expect(recipient.locator('.full-rule img[alt="blancos"]')).toHaveCount(
    1,
  );
  await expect(recipient.locator('.full-rule img[alt="verdes"]')).toHaveCount(
    1,
  );
  await context.close();
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page.reload();
  await expect(page.locator(".card-slot.chosen")).toHaveCount(8);
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/#c1=_0000000$/);
  await expect(page.locator(".card-slot.chosen")).toHaveCount(7);
  await expect(page.locator('[data-action="choose"]')).toHaveCount(8);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(
    await page
      .locator(".effect-line")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
});

test("consultation integrates the effect, example and manual sources without a second clarification block", async ({
  page,
}) => {
  await page.goto("/#p1=race-2");
  await page
    .getByRole("button", {
      name: "Ver regla completa de The Big Cheese",
      exact: true,
    })
    .click();
  const content = page.locator(".full-rule");
  await expect(content).toContainText("elige entre ganar");
  await expect(content).toContainText("redondeando hacia abajo");
  await expect(content).toContainText("No sumes las dos opciones");
  await expect(
    content.getByRole("heading", { name: "Ejemplo", exact: true }),
  ).toBeVisible();
  await expect(content.locator('img[alt="fans"]')).not.toHaveCount(0);
  await expect(page.locator(".clarification")).toHaveCount(0);
  await page.locator(".consultation-sources summary").click();
  await expect(
    page.getByRole("link", { name: "Manual · p. 15 ↗", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Efecto traducido/ }),
  ).toBeVisible();
});

test("card rows keep the translated effect groups, price and colored identity", async ({
  page,
}) => {
  await page.goto("/#p1=race-4");
  const batter = page.locator('[data-id="batter-beaver"]');
  await expect(batter.locator(".effect-line")).toHaveCount(2);
  await expect(batter.locator(".effect-line").first()).toContainText(
    "Elige 2 dados de la zona de robo",
  );
  await expect(batter.locator(".effect-line").nth(1)).toContainText(
    "se ganó cualquier",
  );
  await expect(batter.locator(".card-heading .cost")).toContainText("5");
  expect(
    await batter.evaluate(
      (element) =>
        getComputedStyle(element.closest(".card-slot")).borderLeftWidth,
    ),
  ).toBe("6px");
  const columns = await page
    .locator(".cards-grid")
    .evaluate(
      (element) =>
        getComputedStyle(element).gridTemplateColumns.split(" ").length,
    );
  const width = await page.evaluate(() => innerWidth);
  expect(columns).toBe(width >= 700 ? 2 : 1);
});

test("compact controls filter multiple timings and sort the visible cards", async ({
  page,
}) => {
  await page.goto("/#p1=race-4");
  await expect(page.locator(".table-controls")).toContainText("Filtros");
  await expect(page.locator(".table-controls")).toContainText("Ordenar");

  await page.locator(".filter-menu summary").click();
  await page.locator('[data-action="filter-all"]').uncheck();
  await expect(page.locator(".filter-menu")).toHaveAttribute("open", "");
  await expect(page.locator(".cards-grid .card-slot")).toHaveCount(0);
  await page.locator('[data-action="filter"][data-phase="Correr"]').check();
  await expect(page.locator(".filter-menu")).toHaveAttribute("open", "");
  const runCards = await page.locator(".cards-grid .card-slot").count();
  expect(runCards).toBeGreaterThan(0);
  await page.locator('[data-action="filter"][data-phase="Activo"]').check();
  expect(
    await page.locator(".cards-grid .card-slot").count(),
  ).toBeGreaterThanOrEqual(runCards);

  await page.locator(".order-menu summary").click();
  await page.locator('[data-action="order"][value="name"]').check();
  const names = await page.locator(".card-heading strong").allTextContents();
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
});

test("invalid links show an error and can be replaced with a valid selection", async ({
  page,
}) => {
  await page.goto("/#c1=88888888");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator(".card-slot")).toHaveCount(0);
  await page.locator('[data-preset="race-1"]').click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Símbolos y reglas" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("preset link restores its name and eight cards; custom starts with empty slots", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.locator('[data-preset="race-5"]').click();
  await page.getByRole("button", { name: "Compartir selección" }).click();
  const link = await page.locator("#share-link").inputValue();
  expect(link).toContain("#p1=race-5");
  const context = await browser.newContext();
  const recipient = await context.newPage();
  await recipient.goto(link);
  await expect(recipient.locator(".selection-status")).toContainText(
    "Carrera 5",
  );
  await expect(recipient.locator(".card-heading strong")).toHaveText([
    "Champion",
    "Mr. Bats",
    "Bad Cheese",
    "Up to 11",
    "Llama Shaman",
    "You Bet Jurassican",
    "Dr. Livingstone",
    "Broken Cow",
  ]);
  await expect(recipient.locator('[data-action="choose"]')).toHaveCount(0);
  await context.close();
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page.getByRole("link", { name: "Cubitos, nueva selección" }).click();
  await page.locator('[data-action="custom"]').click();
  await expect(page.locator(".card-slot.empty")).toHaveCount(8);
  await expect(
    page.getByRole("button", { name: "Compartir selección" }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.locator(".card-slot.empty")).toHaveCount(8);
});

test("Fowl Play switch offers Victory Tours, ten-color custom games and own translations", async ({
  page,
}) => {
  await page.goto("/");
  const edition = page.getByRole("switch", { name: /Fowl Play/ });
  await expect(edition).not.toBeChecked();
  await expect(page.locator('[data-preset="cult-of-the-new"]')).toHaveCount(0);
  await page.locator(".edition-switch").click();
  await expect(edition).toBeChecked();
  await expect(page.locator('[data-action="preset"]')).toHaveCount(5);
  await expect(page.locator('[data-preset="race-1"]')).toHaveCount(0);
  await expect(page.locator('[data-action="custom"]')).toContainText("10 cartas");
  await page.locator('[data-action="custom"]').click();
  await expect(page).toHaveURL(/#c2=__________$/);
  await expect(page.locator(".card-slot.empty")).toHaveCount(10);
  await page
    .getByRole("button", { name: "Elegir carta rojo", exact: true })
    .click();
  await expect(page.locator(".selector-option")).toHaveCount(9);
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();

  await page.reload();
  await page.getByRole("link", { name: "Cubitos, nueva selección" }).click();
  await expect(edition).toBeChecked();
  await page.locator('[data-preset="cult-of-the-new"]').click();
  await expect(page.locator(".card-slot.chosen")).toHaveCount(10);
  await expect(page.locator(".preset-context")).toContainText("Pits and Perils");
  await page
    .getByRole("button", { name: "Ver regla completa de Water Lover", exact: true })
    .click();
  await expect(page.locator(".full-rule")).toContainText("pierde 1 movimiento");
  await page.locator(".consultation-sources summary").click();
  await expect(page.locator(".original-text")).toContainText("water space");
  await expect(
    page.getByRole("link", { name: "Fowl Play · p. 4 ↗", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Efecto traducido/ })).toHaveCount(0);
});

test("custom games mix hand-picked and random cards, and choose or draw a track", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('[data-action="random"]')).toHaveCount(0);
  await page.locator('[data-action="custom"]').click();
  await page
    .getByRole("button", { name: "Elegir carta rojo", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Champion");
  await page.locator('[data-action="select"]').click();
  await expect(page).toHaveURL(/#c1=4_______$/);
  await page.getByRole("button", { name: "Completar al azar" }).click();
  await expect(page).toHaveURL(/#c1=4[0-6]{7}$/);
  await expect(page.locator(".card-slot.chosen")).toHaveCount(8);
  await expect(page.locator(".custom-setup")).toContainText(
    "perder dados o robar más dados",
  );

  await page.getByLabel("Pista").selectOption("testing-the-waters");
  await expect(page).toHaveURL(/#c1=4[0-6]{7}&t=testing-the-waters$/);
  await page.getByRole("button", { name: "Sortear pista" }).click();
  await expect(page).toHaveURL(
    /&t=(nothing-goes-right|ahead-of-the-curve|testing-the-waters|still-waters-run-deep)$/,
  );
  await page.getByRole("button", { name: "Sortear de nuevo" }).click();
  await expect(page).toHaveURL(/#c1=[0-6]{8}&t=/);

  await page.getByRole("button", { name: "Empezar partida" }).click();
  await expect(page.locator(".custom-setup")).toHaveCount(0);
  await expect(page.locator(".preset-context")).toContainText("Pista:");
  await page.reload();
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);
  await expect(page.locator(".preset-context")).toContainText("Pista:");

  await page.goto("/#p1=race-4");
  await expect(page.locator(".preset-context")).toContainText(
    "Pista sugerida: Still Waters Run Deep",
  );
});

test("started custom games can be saved, renamed, loaded and deleted in this browser", async ({
  page,
}) => {
  await page.goto("/#c1=01234560&t=testing-the-waters");
  await expect(page.locator('[data-action="lock"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar partida" }).click();
  await page.getByLabel("Nombre").fill("Noche de viernes");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator(".selection-status strong")).toHaveText(
    "Noche de viernes",
  );
  await expect(page.locator(".save-icon.saved")).toHaveCount(1);

  await page.getByRole("button", { name: /^Partida guardada/ }).click();
  await page.getByLabel("Nombre").fill("Viernes");
  await page.getByRole("button", { name: "Cambiar nombre" }).click();
  await expect(page.locator(".selection-status strong")).toHaveText("Viernes");

  await page.goto("/");
  const mine = page.getByRole("region", { name: "Crea tu carrera" });
  await expect(mine.locator(".preset-option").first()).toContainText(
    "Personalizada",
  );
  await expect(mine).toContainText("Pista: Testing the Waters");
  await page.locator(".edition-switch").click();
  await expect(mine.locator(".saved-game")).toHaveCount(0);
  await expect(mine).toContainText("Personalizada");
  await page.locator(".edition-switch").click();
  await mine.getByRole("button", { name: /^Viernes/ }).click();
  await expect(page).toHaveURL(/#c1=01234560&t=testing-the-waters$/);
  await expect(page.locator('[data-action="choose"]')).toHaveCount(0);

  await page.goto("/");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Borrar Viernes" }).click();
  await expect(page.locator(".saved-game")).toHaveCount(0);

  await page.goto("/#p1=race-1");
  await expect(page.locator(".save-icon")).toHaveCount(0);
  await page.goto("/#c1=0123456_");
  await expect(page.locator(".save-icon")).toHaveCount(0);
});

test("Tu turno explains both phases of a round, and the top bar stays visible", async ({
  page,
}) => {
  await page.goto("/#p1=race-2");
  await page.mouse.wheel(0, 1500);
  await expect(page.locator(".topbar")).toBeInViewport();
  await page.getByRole("button", { name: "Tu turno" }).click();
  const dialog = page.locator("#modal");
  await expect(dialog.getByRole("heading", { name: "Tu turno" })).toBeVisible();
  await expect(dialog.locator(".turn-steps li")).toHaveCount(7);
  await expect(dialog).toContainText("Fase 1 · Tirar");
  await expect(dialog).toContainText("Fase 2 · Correr");
  await expect(dialog.locator(".turn-steps strong", { hasText: "presionar" })).toHaveCount(1);
  await expect(dialog.locator(".turn-steps strong", { hasText: "pasar" })).toHaveCount(1);
  await expect(dialog).not.toContainText("Fowl Play:");
  await expect(dialog.locator(".dialog-label .eyebrow")).toHaveText("Ronda · Juego base");
  await page.getByRole("button", { name: "Cerrar" }).click();
  await page.goto("/#p1=do-it-now");
  await page.getByRole("button", { name: "Tu turno" }).click();
  await expect(dialog).toContainText("Fowl Play:");
  await expect(dialog.locator(".dialog-label .eyebrow")).toHaveText("Ronda · Con Fowl Play");
});

test("Símbolos y reglas shows Fowl Play dice and rules only with the switch on", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Símbolos y reglas/ }).click();
  const dialog = page.locator("#modal");
  await expect(dialog.locator(".die-legend > span")).toHaveCount(8);
  await expect(dialog.locator(".help-section")).toHaveCount(0);
  await expect(dialog).not.toContainText("Dado rosa");
  await page.getByRole("button", { name: "Cerrar" }).click();

  await page.locator(".edition-switch").click();
  await page.getByRole("button", { name: /Símbolos y reglas/ }).click();
  await expect(dialog.locator(".die-legend > span")).toHaveCount(10);
  await expect(dialog.locator(".help-section")).toHaveText("Fowl Play");
  await expect(dialog).toContainText("Dado rosa");
});

test("dialogs open with focus on their title, not on the close button", async ({
  page,
}) => {
  await page.goto("/#p1=race-2");
  await page.locator(".card-detail").first().click();
  await expect(page.locator("#modal h2")).toBeFocused();
  await expect(page.locator("#modal .dialog-label .eyebrow")).toHaveText(/^Carrera 2 · Dado /);
  await page.getByRole("button", { name: "Cerrar" }).click();

  await page.goto("/#c1=01234560");
  await page.getByRole("button", { name: "Guardar partida" }).click();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await page.getByRole("button", { name: "Partida guardada" }).click();
  await expect(page.locator("#modal h2")).toBeFocused();
  await expect(page.getByLabel("Nombre")).not.toBeFocused();
});

test("the pinned dialog bar covers the top edge while the content scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/#p1=race-4");
  await page.locator(".card-detail").first().click();
  const modal = page.locator("#modal");
  await modal.evaluate((m) => (m.scrollTop = 250));
  const dialogTop = (await modal.boundingBox()).y;
  const barTop = (await modal.locator(".dialog-top").boundingBox()).y;
  expect(Math.abs(barTop - dialogTop)).toBeLessThanOrEqual(2);
});
