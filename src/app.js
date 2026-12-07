import { PRESETS, readSetup } from "./presets.js";
import { randomSelection } from "./random.js";
import {
	loadSaved,
	saveGame,
	removeSaved,
	findSaved,
	savedEdition,
	NAME_LIMIT,
} from "./saved.js";
import {
	tracksFor,
	splitTrack,
	findTrack,
	withTrack,
	randomTrack,
} from "./tracks.js";
import {
	COLORS,
	emptySelection,
	encodeSelection,
	decodeSelection,
	chooseCard,
	isComplete,
	selectedCards,
	shareUrl,
	normalize,
	editionOf,
	colorsFor,
	cardsForEdition,
} from "./selection.js";
import {
	escapeHtml as esc,
	dice,
	cardSlot,
	selectorOptions,
	ruleIcon,
	summaryWithIcons,
	phases,
} from "./views.js";

const app = document.querySelector("#app");
const modal = document.querySelector("#modal");
async function loadJson(path, message) {
	const response = await fetch(path);
	if (!response.ok) throw new Error(message);
	return response.json();
}
const [baseCards, fowlPlayCards, consultations] = await Promise.all([
	loadJson("./src/data/cards.json", "No se pudieron cargar las cartas."),
	loadJson(
		"./src/data/fowl-play-cards.json",
		"No se pudieron cargar las cartas de Fowl Play.",
	),
	loadJson(
		"./src/data/consultations.json",
		"No se pudieron cargar las consultas.",
	),
]);
const cards = [...baseCards, ...fowlPlayCards];
const PDF = {
	base: "./Cubitos_BaseGame_Rulebook_Optimized.pdf",
	fowl: "./Cubitos_FowlPlay_Rulebook-v4-0.pdf",
	translation: "./Cubitos_Traduccion_cartas.pdf",
};
const FOWL_PREFERENCE = "cubitos-fowl-play";
// Some browsers block localStorage (private mode): saving then explains why.
const storage = (() => {
	try {
		localStorage.getItem(FOWL_PREFERENCE);
		return localStorage;
	} catch {
		return {
			getItem: () => null,
			setItem: () => {
				throw new Error("Storage unavailable");
			},
		};
	}
})();
let selection = emptySelection();
let mode = "start";
let preset = null;
let linkError = "";
// Main-menu switch: which presets and how many colors a new custom game offers.
// A link always shows its own edition; the switch only shapes new choices.
let fowlEnabled = readPreference();
const PHASES = ["Ahora", "Activo", "Correr"];
let phaseFilters = new Set(PHASES);
let cardOrder = "manual";
let filtersOpen = false;
// Custom games are picked once, then locked like a preset: cards stay
// changeable only until "Empezar partida". A complete link always opens locked.
let editing = false;
// Track chosen for a custom game (presets carry their own suggestion).
let track = null;
let selectorColor;
let toastTimer;
let dialogOpener;

function readLink() {
	try {
		const { setup, trackId } = splitTrack(location.hash);
		({ selection, mode, preset } = readSetup(setup, decodeSelection));
		track = mode === "custom" ? findTrack(trackId, editionOf(selection)) : null;
		linkError = "";
	} catch (error) {
		selection = emptySelection();
		mode = "start";
		preset = null;
		track = null;
		linkError = error.message;
	}
	editing = mode === "custom" && !isComplete(selection);
	if (editionOf(selection) === "fowl") fowlEnabled = true;
	phaseFilters = new Set(PHASES);
	cardOrder = "manual";
	filtersOpen = false;
}

function readPreference() {
	try {
		return localStorage.getItem(FOWL_PREFERENCE) === "on";
	} catch {
		return false;
	}
}

function savePreference() {
	try {
		localStorage.setItem(FOWL_PREFERENCE, fowlEnabled ? "on" : "off");
	} catch {
		// Private browsing may block storage; the switch still works this visit.
	}
}

function render() {
	const colors = colorsFor(selection);
	const edition = editionOf(selection);
	const chosen = selectedCards(selection, cards);
	const count = chosen.filter(Boolean).length;
	const total = selection.length;
	const complete = isComplete(selection);
	const started = mode === "custom" && complete && !editing;
	const saved = started ? findSaved(loadSaved(storage), currentHash()) : null;
	const visible = colors.filter(
		(_, index) =>
			!complete ||
			chosen[index].phases.some((phase) => phaseFilters.has(phase)),
	).sort((left, right) => {
		if (cardOrder === "manual")
			return colors.indexOf(left) - colors.indexOf(right);
		const leftCard = chosen[colors.indexOf(left)];
		const rightCard = chosen[colors.indexOf(right)];
		if (cardOrder === "price")
			return (
				leftCard.cost - rightCard.cost ||
				leftCard.name.localeCompare(rightCard.name, "es")
			);
		return leftCard.name.localeCompare(rightCard.name, "es");
	});
	app.innerHTML = `
    <header class="topbar"><a class="brand" href="./" aria-label="Cubitos, nueva selección"><img src="./assets/branding/logo.webp" alt="Cubitos"><span>CONSULTA DE CARTAS</span></a>
      <nav class="topbar-actions" aria-label="Ayuda"><button class="text-button help-button" data-action="turn">Tu turno</button><button class="text-button help-button" data-action="help">Símbolos y reglas <span aria-hidden="true">?</span></button></nav>
    </header>
    <main>
      ${linkError ? `<div class="error" role="alert"><strong>Revisa el enlace</strong><p>${esc(linkError)} Puedes empezar una nueva selección.</p></div>` : ""}
      ${mode === "start"
			? setupChoices()
			: `      <section class="selection-bar" aria-label="Selección de cartas"><div class="selection-status"><div><strong>${preset ? esc(preset.name) : saved ? esc(saved.name) : "Selección personalizada"}</strong><span>${count} de ${total} cartas${edition === "fowl" ? ' · <span class="edition-tag">Fowl Play</span>' : ""}${complete ? "" : " · Una por color"}</span></div></div>
        <div class="bar-actions">${started ? `<button class="share-icon save-icon${saved ? " saved" : ""}" data-action="save" aria-label="${saved ? "Partida guardada" : "Guardar partida"}" title="${saved ? "Partida guardada" : "Guardar partida"}">${uiIcon("save")}</button>` : ""}<button class="share-icon" data-action="share" ${complete ? "" : "disabled"} aria-label="Compartir selección" title="Compartir selección">${uiIcon("share")}</button></div>
      </section>
      ${preset ? presetContext(preset) : ""}
      ${mode === "custom" ? customSetup(complete) : ""}
      <div class="table-toolbar"><div class="preset-actions">${editing && complete ? '<button class="button primary lock-selection" data-action="lock">Empezar partida</button>' : ""}</div>${complete ? tableControls() : ""}</div>
      <div class="cards-grid">${visible.map((color) => cardSlot(color, chosen[colors.indexOf(color)], editing, optionsFor(color, edition).length)).join("") || '<p class="empty-results">Ninguna de estas cartas tiene habilidades en ese momento.</p>'}</div>

`
		}
    </main>
    <footer><span>Un compañero de consulta para Cubitos · John D. Clair / AEG</span><div><a href="${PDF.translation}" target="_blank" rel="noopener">Hoja en español ↗</a><a href="${PDF.base}" target="_blank" rel="noopener">Reglamento original ↗</a><a href="${PDF.fowl}" target="_blank" rel="noopener">Reglamento Fowl Play ↗</a></div></footer>`;
}

function optionsFor(color, edition) {
	return cardsForEdition(cards, edition).filter(
		(card) => card.color === color.id,
	);
}

function customSetup(complete) {
	if (!editing)
		return track
			? `<aside class="preset-context"><strong>Pista:</strong> ${esc(track.name)}</aside>`
			: "";
	const empty = selection.every((code) => code === null);
	const cardsLabel = complete
		? "Sortear de nuevo"
		: empty
			? "Sortear cartas"
			: "Completar al azar";
	const options = tracksFor(editionOf(selection))
		.map(
			(t) =>
				`<option value="${t.id}" ${track?.id === t.id ? "selected" : ""}>${esc(t.name)}</option>`,
		)
		.join("");
	return `<aside class="custom-setup" aria-label="Preparar partida personalizada">
    <div class="setup-row"><span class="setup-label">Cartas</span><button class="text-button" data-action="random-cards">${cardsLabel}</button><span class="setup-hint">El sorteo incluye al menos una carta que permite perder dados o robar más dados (<a href="${PDF.base}#page=8" target="_blank" rel="noopener">reglamento, p. 8 ↗</a>).</span></div>
    <div class="setup-row"><label class="setup-label" for="track-select">Pista</label><select id="track-select"><option value="" ${track ? "" : "selected"}>Sin elegir</option>${options}</select><button class="text-button" data-action="random-track">Sortear pista</button></div>
  </aside>`;
}

function presetContext(p) {
	const source =
		p.edition === "fowl"
			? `<a href="${PDF.fowl}#page=3" target="_blank" rel="noopener">Reglamento Fowl Play · p. 3 ↗</a>`
			: `<a href="${PDF.base}#page=8" target="_blank" rel="noopener">Reglamento · p. 8 ↗</a>`;
	return `<aside class="preset-context"><strong>Pista sugerida:</strong> ${esc(p.track)}${p.note ? `<p>${esc(p.note)}</p>` : ""}${source}</aside>`;
}

function tableControls() {
	const allSelected = phaseFilters.size === PHASES.length;
	return `<div class="table-controls">
    <details class="menu-control filter-menu" ${filtersOpen ? "open" : ""}><summary>${uiIcon("filter")}<span>Filtros</span></summary><div class="menu-panel" role="group" aria-label="Filtrar por momento de activación">
      <label><input type="checkbox" data-action="filter-all" ${allSelected ? "checked" : ""}> Todas</label>
      ${PHASES.map((phase) => `<label><input type="checkbox" data-action="filter" data-phase="${phase}" ${phaseFilters.has(phase) ? "checked" : ""}> ${phase}</label>`).join("")}
    </div></details>
    <details class="menu-control order-menu"><summary>${uiIcon("sort")}<span>Ordenar</span></summary><div class="menu-panel" role="radiogroup" aria-label="Orden de las cartas">
      ${[
			["manual", "Orden del manual"],
			["price", "Precio"],
			["name", "Alfabético"],
		]
			.map(
				([value, label]) =>
					`<label><input type="radio" name="card-order" data-action="order" value="${value}" ${cardOrder === value ? "checked" : ""}> ${label}</label>`,
			)
			.join("")}
    </div></details>
  </div>`;
}

function uiIcon(name) {
	const icons = {
		share:
			'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5m0-5-9 9m9 0v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4"/></svg>',
		filter:
			'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="12" cy="17" r="2"/></svg>',
		save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>',
		sort: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h10M8 12h7m-7 6h4M4 5v14m0 0-2-2m2 2 2-2"/></svg>',
	};
	return icons[name];
}

function setupChoices() {
	const presetButton = (p) =>
		`<button class="preset-option" data-action="preset" data-preset="${p.id}" aria-label="${esc(p.name)}" aria-describedby="hint-${p.id}"><strong>${esc(p.name.split(" · ")[0])}</strong><span id="hint-${p.id}">${esc(p.summary)}</span></button>`;
	const group = (name) =>
		PRESETS.filter((p) => p.group === name)
			.map(presetButton)
			.join("");
	const size = fowlEnabled ? 10 : 8;
	const edition = fowlEnabled ? "fowl" : "base";
	const savedGames = loadSaved(storage).filter(
		(game) => savedEdition(game.hash) === edition,
	);
	const custom = `<button class="preset-option custom-choice" data-action="custom"><strong>Personalizada</strong><span>Elige o sortea las ${size} cartas y la pista</span></button>`;
	const own = `<section class="preset-group" aria-label="Crea tu carrera"><h2>Crea tu carrera${savedGames.length ? " <span>Guardadas en este navegador</span>" : ""}</h2><div class="preset-grid">${custom}${savedGames.map(savedButton).join("")}</div></section>`;
	return `<section class="setup-choices" aria-label="Elige cómo preparar tu partida">
    <div class="setup-heading"><h1>Elige carrera</h1>
      <label class="edition-switch"><input type="checkbox" role="switch" data-action="edition" ${fowlEnabled ? "checked" : ""}><span class="switch-track" aria-hidden="true"></span><span class="switch-label"><strong>Fowl Play</strong><small>Expansión</small></span></label>
    </div>
    ${fowlEnabled
			? `<section class="preset-group" aria-label="Victory Tours"><h2>Victory Tours <span>Fowl Play</span></h2><div class="preset-grid">${group("Victory Tours")}</div></section>
    <a class="source-link" href="${PDF.fowl}#page=3" target="_blank" rel="noopener">Presets de Fowl Play ↗</a>`
			: `<section class="preset-group"><h2>Champion Tours</h2><div class="preset-grid">${group("Champion Tours")}</div></section>
    <section class="preset-group"><h2>Tour de Cube <span>Avanzadas</span></h2><div class="preset-grid">${group("Tour de Cube")}</div></section>
    <a class="source-link" href="${PDF.base}#page=8" target="_blank" rel="noopener">Presets del manual ↗</a>`
		}
    ${own}
  </section>`;
}

function savedButton(game) {
	const track = findTrack(
		splitTrack(game.hash).trackId,
		savedEdition(game.hash),
	);
	return `<div class="saved-game"><button class="preset-option" data-action="load-saved" data-hash="${esc(game.hash)}"><strong>${esc(game.name)}</strong><span>${track ? `Pista: ${esc(track.name)}` : "Sin pista elegida"}</span></button><button class="delete-saved" data-action="delete-saved" data-hash="${esc(game.hash)}" aria-label="Borrar ${esc(game.name)}" title="Borrar de mis partidas">×</button></div>`;
}

// Both phases of a round (base rulebook pp. 10–11), in the app's own terms.
function showTurn() {
	const step = (number, title, text) =>
		`<li><span class="turn-number">${number}</span><div><strong>${title}</strong><p>${summaryWithIcons(text).replace(/[*]{2}(.+?)[*]{2}/g, "<strong>$1</strong>")}</p></div></li>`;
	const fowl = fowlEnabled
		? `<p class="turn-note"><strong>Fowl Play:</strong> ${summaryWithIcons("si usaste un dado rosa con el símbolo especial, pierdes 1 movimiento antes de mover. Si terminas en un foso donde no empezaste la ronda, ganas 1 dado gris en tu descarte.")}</p>`
		: "";
	openDialog(
		`<h2>Tu turno</h2><p class="dialog-intro">Cada ronda tiene dos fases. Todos juegan a la vez la fase Tirar y, cuando todos terminan, la fase Correr. Al acabar la ronda, el dado de jugador inicial pasa al siguiente jugador en sentido horario.</p>
		<section class="turn-phase turn-roll"><h3>Fase 1 · Tirar</h3><ol class="turn-steps">
		${step(1, "Robar", "Pasa dados de tu zona de robo a tu zona de tirar hasta tener tu cantidad de robo: 9 al empezar, +1 por cada ficha de mano y +1 por cada línea roja que estés detrás del líder. Eliges qué dados; los que quedaron de la ronda anterior cuentan. Si tu zona de robo se vacía, pasa allí todo tu descarte y sigue. El dado de jugador inicial no cuenta.")}
		${step(2, "Tirar", "Tira todos los dados de tu zona de tirar. Cualquier cara con algo es un éxito; la cara vacía es un fallo.")}
		${step(3, "Mover los éxitos", "Todos los éxitos pasan a tu zona activa (es obligatorio) y los vacíos se quedan. Las habilidades Ahora se usan al colocarlos. Luego elige: **presionar** (vuelve al paso 2 con los dados que quedan) o **pasar** (terminas la fase).")}
		</ol>
		<div class="turn-note"><strong>Fallar.</strong> ${summaryWithIcons("Con 3 o más dados en tu zona activa, presionar es arriesgado: si todos salen vacíos, fallas. Desde que arriesgas una vez, arriesgas en cada tirada de esa fase. Al fallar, todos tus dados activos van al descarte, puedes descartar también los que quieras de tu zona de tirar y avanzas 1 en el marcador de fans, ganando lo que muestre la casilla.")}</div>
		<p class="turn-order">Si alguien quiere esperar a ver qué hacen los demás, actúa primero quien tenga más dados en su zona de tirar (empate: desde el jugador inicial, en sentido horario).</p>
		<a class="source-link" href="${PDF.base}#page=10" target="_blank" rel="noopener">Reglamento · p. 10 ↗</a></section>
		<section class="turn-phase turn-run"><h3>Fase 2 · Correr</h3><ol class="turn-steps" start="4">
		${step(4, "Usar habilidades", "Usa tus habilidades Correr en el orden que quieras. Cuando todos estén listos, se comparan las espadas de la zona activa y se resuelve la carta roja. Después sigue con tus habilidades y suma tus movimientos y monedas.")}
		${step(5, "Mover", "Avanza 1 casilla por movimiento; los demás corredores no bloquean. Por cada 4 monedas o créditos (puedes combinarlos) ganas 1 movimiento más; nunca al revés. Lo que no uses se pierde. Si terminas en una casilla de premio donde no empezaste la ronda, lo ganas; atajos y propulsores se usan al pasar por ellos.")}
		${step(6, "Comprar", "Compra hasta 2 dados de colores distintos con monedas y créditos; van a tu descarte. Las monedas que sobran se pierden; los créditos se guardan.")}
		${step(7, "Descartar", "Todos los dados de tu zona activa van al descarte. Los que siguen en tu zona de tirar se quedan para la próxima ronda.")}
		</ol>${fowl}
		<p class="turn-order">Si alguien quiere esperar, o una bandeja no tiene dados para todos, Mover, Comprar y Descartar se juegan por turnos desde el jugador inicial, en sentido horario.</p>
		<a class="source-link" href="${PDF.base}#page=11" target="_blank" rel="noopener">Reglamento · p. 11 ↗</a></section>
		<p class="turn-order"><strong>Final.</strong> Cuando un corredor llega a la meta, se termina la ronda. Si llegan varios, gana quien avance más allá de la salida.</p>`,
		false,
		`Ronda · ${editionLabel()}`,
	);
}

// Short name of what is on the table: preset, saved game or custom.
function tableName() {
	if (preset) return preset.name.split(" · ")[0];
	return (
		findSaved(loadSaved(storage), currentHash())?.name ?? "Personalizada"
	);
}

const editionLabel = () => (fowlEnabled ? "Con Fowl Play" : "Juego base");

function showSave() {
	const hash = currentHash();
	const existing = findSaved(loadSaved(storage), hash);
	const name =
		existing?.name ||
		`Partida del ${new Date().toLocaleDateString("es", { day: "numeric", month: "short" })}`;
	openDialog(
		`<h2>${existing ? "Partida guardada" : "Guardar partida"}</h2><p class="dialog-intro">Se guarda en este navegador, con sus cartas y su pista. La encontrarás en «Crea tu carrera» del menú principal. Para usarla en otro dispositivo, comparte el enlace.</p><form id="save-form"><label class="search-label" for="save-name">Nombre</label><input id="save-name" value="${esc(name)}" maxlength="${NAME_LIMIT}" required autocomplete="off"><div class="save-actions"><button class="button primary" type="submit">${existing ? "Cambiar nombre" : "Guardar"}</button>${existing ? `<button class="text-button delete-game" type="button" data-action="delete-saved" data-hash="${esc(hash)}">Borrar</button>` : ""}</div></form><p id="save-status" class="copy-status" role="status"></p>`,
		false,
		`${selection.length} cartas · ${track?.name ?? "Sin pista"}`,
	);
	// Ready to type a new name on desktop; on phones it would open the keyboard.
	if (!existing && matchMedia("(pointer: fine)").matches)
		modal.querySelector("#save-name").select();
}

function submitSave() {
	const input = modal.querySelector("#save-name");
	try {
		saveGame(storage, input.value, currentHash());
	} catch (error) {
		modal.querySelector("#save-status").textContent = error.message;
		input.focus();
		return;
	}
	closeDialog();
	render();
	notify("Partida guardada en «Crea tu carrera».");
}

function deleteSaved(hash) {
	const game = findSaved(loadSaved(storage), hash);
	if (!game || !confirm(`¿Borrar «${game.name}» de tus partidas?`)) return;
	removeSaved(storage, hash);
	if (modal.open) closeDialog();
	render();
	notify("Partida borrada.");
}

function navigateSetup(hash) {
	history.pushState(null, "", hash || location.pathname + location.search);
	readLink();
	render();
}

function currentHash() {
	return withTrack(encodeSelection(selection), track);
}

function setTrack(next) {
	track = next;
	history.replaceState(null, "", currentHash());
	render();
}

function updateSelection(next) {
	mode = "custom";
	editing = true;
	preset = null;
	selection = next;
	linkError = "";
	phaseFilters = new Set(PHASES);
	cardOrder = "manual";
	filtersOpen = false;
	const nextHash = currentHash();
	if (location.hash !== nextHash) history.pushState(null, "", nextHash);
	render();
}

function notify(message) {
	clearTimeout(toastTimer);
	const toast = document.querySelector("#toast");
	toast.textContent = message;
	toast.classList.add("visible");
	toastTimer = setTimeout(() => toast.classList.remove("visible"), 4500);
}

function openDialog(html, drawer = false, label = "") {
	if (!modal.open) dialogOpener = document.activeElement;
	modal.className = drawer ? "drawer" : "";
	modal.style.transform = "";
	modal.innerHTML = `<div class="dialog-top"><span class="dialog-label"><span class="eyebrow">${esc(label)}</span><strong class="dialog-title" aria-hidden="true"></strong></span><button class="icon-button" data-action="close" aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>${html}`;
	// The top bar stays while the text scrolls; it shows the title once the
	// heading has scrolled away, so the dialog can be closed from anywhere.
	modal.querySelector(".dialog-title").textContent =
		modal.querySelector("h2")?.textContent ?? "";
	if (!modal.open) modal.showModal();
	// Start on the title, not on the first button: screen readers announce it,
	// and no focus ring appears on the close button.
	const heading = modal.querySelector("h2");
	if (heading) {
		heading.tabIndex = -1;
		heading.focus({ preventScroll: true });
	}
	modal.scrollTop = 0;
	updateDialogTop();
}

function updateDialogTop() {
	const top = modal.querySelector(".dialog-top");
	const heading = modal.querySelector("h2");
	if (!top) return;
	modal.classList.toggle("scrolled", modal.scrollTop > 0);
	modal.classList.toggle(
		"show-title",
		Boolean(heading) &&
			heading.getBoundingClientRect().bottom <
				top.getBoundingClientRect().bottom,
	);
}
modal.addEventListener("scroll", updateDialogTop, { passive: true });

function closeDialog() {
	modal.close();
	if (dialogOpener?.isConnected) dialogOpener.focus({ preventScroll: true });
}

function openSelector(colorId) {
	if (!editing) return;
	selectorColor = colorsFor(selection).find((color) => color.id === colorId);
	if (!selectorColor) return;
	openDialog(
		`<div class="selector-heading">${dice(selectorColor)}<div><h2>${selectorColor.name}</h2></div></div><label class="search-label" for="card-search">Busca por nombre o efecto</label><input id="card-search" type="search" placeholder="Nombre, movimiento, créditos…" autocomplete="off"><div id="selector-results" class="selector-grid"></div>`,
		false,
		`Elegir carta · ${optionsFor(selectorColor, editionOf(selection)).length} opciones`,
	);
	// Fixed height on phones: the sheet does not jump while results filter.
	modal.classList.add("selector-sheet");
	renderSelector("");
	modal.querySelector("input").focus();
}

function renderSelector(query) {
	const terms = normalize(query).trim().split(/\s+/);
	const matches = optionsFor(selectorColor, editionOf(selection)).filter(
		(card) =>
			terms.every((term) =>
				normalize(
					`${card.name} ${card.summary} ${card.text} ${consultations[card.id].sections.flatMap((section) => section.paragraphs).join(" ")}`,
				).includes(term),
			),
	);
	modal.querySelector("#selector-results").innerHTML = selectorOptions(
		matches,
		selectorColor,
		selection[COLORS.indexOf(selectorColor)],
	);
}

function showDetail(id) {
	const card = cards.find((card) => card.id === id);
	if (!card) return;
	const color = COLORS.find((color) => color.id === card.color);
	const consultation = consultations[card.id];
	openDialog(
		`<div class="detail-heading" style="--accent:${color.color}">${dice(color)}<div><h2>${esc(card.name)}</h2><span class="detail-chips"><span class="cost-chip" aria-label="Precio: ${card.cost} monedas">${card.cost} ${ruleIcon("monedas")}</span>${phases(card)}${card.expansion ? '<span class="edition-tag">Fowl Play</span>' : ""}</span></div></div>
    <div class="full-rule">${consultation.sections.map((section) => `<section class="consultation-section"><h3>${esc(section.title)}</h3>${section.paragraphs.map((text) => `<p>${summaryWithIcons(text, card.color)}</p>`).join("")}</section>`).join("")}</div>
    ${consultationSources(card, consultation)}`,
		true,
		`${tableName()} · Dado ${color.name.toLowerCase()}`,
	);
}

function consultationSources(card, consultation) {
	const link = (pdf, page, label) =>
		`<a href="${pdf}#page=${page}" target="_blank" rel="noopener">${label} · p. ${page} ↗</a>`;
	const fowl = card.expansion === "fowl-play";
	const links = [
		...(consultation.fowlPlayPages || []).map((page) =>
			link(PDF.fowl, page, "Fowl Play"),
		),
		...consultation.rulebookPages.map((page) =>
			link(PDF.base, page, fowl ? "Manual base" : "Manual"),
		),
		...(consultation.translationPage
			? [link(PDF.translation, consultation.translationPage, "Efecto traducido")]
			: []),
	];
	const intro = fowl
		? "Traducción propia (no oficial) del texto impreso en la carta, con las aclaraciones del reglamento de Fowl Play y las reglas del juego base."
		: "Reglas y aclaraciones del manual, complementadas con el efecto traducido.";
	return `<details class="consultation-sources"><summary>Fuentes de esta consulta</summary><p>${intro}</p>${fowl ? `<p class="original-text" lang="en"><strong>Texto original:</strong> ${esc(card.originalText)}</p>` : ""}<div class="source-links">${links.join("")}</div>${consultation.sourceDecision ? `<p>${esc(consultation.sourceDecision)}</p>` : ""}</details>`;
}

function showShare() {
	const url = preset
		? location.href
		: withTrack(shareUrl(location.href, selection), track);
	const local = ["localhost", "127.0.0.1"].includes(location.hostname);
	openDialog(
		`<h2>La misma selección para todos</h2><p class="dialog-intro">Quien abra este enlace verá directamente estas ${selection.length} cartas. No necesita configurar nada.</p><label class="search-label" for="share-link">Enlace de la selección</label><input id="share-link" value="${esc(url)}" readonly><button class="button primary copy-button" data-action="copy">Copiar enlace</button><p id="copy-status" class="copy-status" role="status"></p>${local ? '<p class="local-share-note">Esta dirección solo abre en tu equipo. Para compartir con otras personas, abre la aplicación desde su dirección pública.</p>' : ""}`,
		false,
		`${tableName()} · ${selection.length} cartas`,
	);
}

async function copyLink() {
	const input = modal.querySelector("#share-link");
	try {
		await navigator.clipboard.writeText(input.value);
		modal.querySelector("#copy-status").textContent =
			`Enlace copiado. Las ${selection.length} cartas están incluidas.`;
	} catch {
		input.focus();
		input.select();
		modal.querySelector("#copy-status").textContent =
			"Selecciona y copia este enlace para compartirlo.";
	}
}

const actions = {
	choose: (element) => openSelector(element.dataset.color),
	select: (element) => {
		const color = element.dataset.color;
		updateSelection(chooseCard(selection, color, Number(element.dataset.code)));
		closeDialog();
		app
			.querySelector(`[data-action="choose"][data-color="${color}"]`)
			?.focus({ preventScroll: true });
	},
	detail: (element) => showDetail(element.dataset.id),
	"filter-all": (element) => {
		phaseFilters = element.checked ? new Set(PHASES) : new Set();
		filtersOpen = true;
		render();
	},
	filter: (element) => {
		if (element.checked) phaseFilters.add(element.dataset.phase);
		else phaseFilters.delete(element.dataset.phase);
		filtersOpen = true;
		render();
	},
	order: (element) => {
		cardOrder = element.value;
		filtersOpen = false;
		render();
	},
	preset: (element) => {
		const chosen = PRESETS.find((p) => p.id === element.dataset.preset);
		if (chosen) navigateSetup(`#p1=${chosen.id}`);
	},
	"random-cards": () =>
		updateSelection(
			randomSelection(cards, editionOf(selection), Math.random, selection),
		),
	"random-track": () => setTrack(randomTrack(editionOf(selection))),
	custom: () =>
		navigateSetup(
			encodeSelection(emptySelection(fowlEnabled ? "fowl" : "base")),
		),
	lock: () => {
		editing = false;
		render();
		app.querySelector(".share-icon")?.focus({ preventScroll: true });
	},
	edition: (element) => {
		fowlEnabled = element.checked;
		savePreference();
		render();
		app.querySelector('[data-action="edition"]')?.focus();
	},
	reset: () => navigateSetup(""),
	save: showSave,
	turn: showTurn,
	"load-saved": (element) => navigateSetup(element.dataset.hash),
	"delete-saved": (element) => deleteSaved(element.dataset.hash),
	share: showShare,
	copy: copyLink,
	close: closeDialog,
	help: () =>
		openDialog(
			`<h2>Símbolos y reglas</h2><h3>Tipos de dado</h3><div class="die-legend">${COLORS.slice(0, fowlEnabled ? 10 : 8).map((color) => `<span>${dice(color)} ${esc(color.name)}</span>`).join("")}</div><p class="legend-note">El rostro o emblema identifica el tipo de dado. En una regla, «dado» se refiere al dado completo; «símbolo», al resultado de su cara.</p><h3>Recursos y efectos</h3><div class="icon-legend">${["movimiento", "monedas", "créditos", "espadas", "fans", "fichas de mano", "símbolo especial"].map((label) => `<span>${ruleIcon(label)} ${label}</span>`).join("")}</div><div class="timing-help"><h3>Ahora</h3><p>Al colocar en tu zona activa el dado con ese símbolo. Si coinciden varias habilidades, eliges el orden.</p><h3>Activo</h3><p>Mientras el dado esté en tu zona activa. Respeta la condición de la carta: algunas se usan al presionar o al fallar.</p><h3>Correr</h3><p>Solo durante la fase Correr. Puedes ordenar tus habilidades Correr como prefieras, respetando los pasos indicados.</p><h3>Símbolo especial</h3><p>Añade el efecto especial al normal. Si usas el efecto normal, también debes aplicar el especial. Algunas pérdidas de dados son obligatorias aunque decidas no usar el beneficio.</p></div><a class="source-link" href="${PDF.base}#page=9" target="_blank" rel="noopener">Reglamento original · p. 9 ↗</a>${
				fowlEnabled
					? `<h3 class="help-section">Fowl Play</h3><div class="timing-help"><h3>${dice(COLORS[8])} Dado rosa</h3><p>Si usas un dado rosa que muestra el símbolo especial, pierdes 1 movimiento en tu paso Mover, antes de mover tu corredor, aunque su carta no tenga efecto especial. No puede dejarte por debajo de 0. El movimiento que usas antes de Mover no se reduce.</p><h3>${dice(COLORS[9])} Dado turquesa</h3><p>Su símbolo «1» te da 1 crédito, que puedes guardar para rondas futuras.</p><h3>+ tirar</h3><p>Algunas cartas muestran «+1» o «+2» con el símbolo de Tirar: elige esa cantidad de dados de tu zona de robo y tíralos, como Dugout. El reglamento de Fowl Play no lo define; es nuestra interpretación.</p><h3>Fosos</h3><p>Son casillas de peligro. Si terminas tu paso Mover en un foso donde no empezaste la ronda, ganas 1 dado gris (claro u oscuro) y lo colocas en tu Descarte. Atravesarlo no tiene efecto.</p></div><a class="source-link" href="${PDF.fowl}#page=1" target="_blank" rel="noopener">Reglamento Fowl Play · p. 1 ↗</a>`
					: ""
			}`,
			false,
			`Leyenda · ${editionLabel()}`,
		),
};

document.addEventListener("click", async (event) => {
	const insideMenu = event.target.closest(".menu-control");
	app.querySelectorAll(".menu-control[open]").forEach((menu) => {
		if (menu !== insideMenu) menu.open = false;
	});
	const element = event.target.closest("[data-action]");
	if (!element || element.disabled) return;
	const action = actions[element.dataset.action];
	if (!action) return;
	try {
		await action(element);
	} catch (error) {
		notify(error.message);
	}
});
document.addEventListener(
	"toggle",
	(event) => {
		if (!event.target.matches?.(".menu-control")) return;
		if (event.target.matches(".filter-menu")) filtersOpen = event.target.open;
		if (event.target.open) {
			app.querySelectorAll(".menu-control[open]").forEach((menu) => {
				if (menu !== event.target) menu.open = false;
			});
		}
	},
	true,
);
app.addEventListener("change", (event) => {
	if (event.target.id !== "track-select") return;
	setTrack(
		tracksFor(editionOf(selection)).find((t) => t.id === event.target.value) ||
		null,
	);
	app.querySelector("#track-select")?.focus();
});
modal.addEventListener("submit", (event) => {
	if (event.target.id !== "save-form") return;
	event.preventDefault();
	submitSave();
});
modal.addEventListener("input", (event) => {
	if (event.target.id === "card-search") renderSelector(event.target.value);
});
modal.addEventListener("click", (event) => {
	if (event.target !== modal) return;
	const bounds = modal.getBoundingClientRect();
	if (
		event.clientX < bounds.left ||
		event.clientX > bounds.right ||
		event.clientY < bounds.top ||
		event.clientY > bounds.bottom
	)
		closeDialog();
});
// Phones: dialogs are bottom sheets that close with a swipe down, only when
// their content is scrolled to the top.
const sheetQuery = matchMedia("(max-width: 760px)");
let swipe;
const resetSwipe = () => {
	swipe = undefined;
	modal.style.transform = "";
};
modal.addEventListener(
	"touchstart",
	(event) => {
		swipe =
			sheetQuery.matches && modal.scrollTop <= 0 && event.touches.length === 1
				? { startY: event.touches[0].clientY, distance: 0 }
				: undefined;
	},
	{ passive: true },
);
modal.addEventListener(
	"touchmove",
	(event) => {
		if (!swipe) return;
		swipe.distance = event.touches[0].clientY - swipe.startY;
		if (swipe.distance < 0 || modal.scrollTop > 0) return resetSwipe();
		modal.style.transform = `translateY(${swipe.distance}px)`;
	},
	{ passive: true },
);
modal.addEventListener("touchend", () => {
	const shouldClose = swipe?.distance > 90;
	resetSwipe();
	if (shouldClose) closeDialog();
});
modal.addEventListener("touchcancel", resetSwipe);
window.addEventListener("hashchange", () => {
	readLink();
	closeDialog();
	render();
});
window.addEventListener("popstate", () => {
	readLink();
	closeDialog();
	render();
});
readLink();
render();
