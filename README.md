# Cubitos · consulta de cartas

Herramienta en español para elegir uno de los presets de los reglamentos o una selección personalizada. Los presets cargan sus cartas y la pista sugerida; no se editan. Las cartas individuales solo se eligen en Personalizada, desde el menú principal: se pueden cambiar mientras se arma la selección y, al pulsar «Empezar partida», quedan fijas como un preset. Un enlace con todas las cartas siempre se abre fijo. Ofrece resúmenes breves y el texto completo al tocar. No registra jugadores ni el progreso de la partida.

En Personalizada cada carta se elige a mano o al azar: «Sortear cartas» llena los colores vacíos (o todos, si ya estaban completos) y conserva las cartas ya elegidas. El sorteo sigue los consejos de «Create Your Own» (reglamento, p. 8): al menos una carta que permite perder dados o robar más dados. El consejo de costes («al menos 2 o 3 cartas de 5 o menos») no necesita filtro: todas las cartas verdes, cafés y blancas (y las turquesas) cuestan 5 o menos, así que cualquier partida lo cumple; una prueba lo vigila por si cambian las cartas. Las cartas que cuentan para lo primero están listadas, con su criterio, en `src/random.js`.

La pista también se elige o se sortea: las cuatro del juego base y, con Fowl Play, Pits and Perils e Island Hopper (`src/tracks.js`). Viaja en el enlace tras las cartas (`#c1=00000000&t=testing-the-waters`). Los presets muestran su «Pista sugerida».

Una partida personalizada ya empezada se puede guardar con un nombre («Guardar partida»). Se guarda en el navegador (`localStorage`, clave `cubitos-saved-games`, `src/saved.js`) junto con su enlace, y aparece en «Crea tu carrera», al final del menú principal, junto a Personalizada, filtrada por el interruptor de Fowl Play. No se sincroniza entre dispositivos: para eso está el enlace.

El interruptor «Fowl Play» del menú principal cambia a la expansión: solo muestra los cinco Victory Tours (reglamento de Fowl Play, p. 3) y una Personalizada de diez colores con las 86 cartas. Apagado, solo se ofrece el juego base: los diez presets del reglamento (p. 8) y una Personalizada de ocho colores con las 56 cartas originales. La preferencia se recuerda en el navegador; un enlace siempre muestra su propia edición.

## Uso local

Con Node.js 22 o posterior: `npm run dev`, abrir http://localhost:5174. Los cambios en código y recursos recargan automáticamente la página y conservan la selección del enlace. La aplicación no requiere instalar dependencias para ejecutarse.

`npm start` sirve la aplicación sin recarga automática. `npm run build` prepara `dist` para alojamiento estático. Para compartir con otros equipos, publicar esa carpeta y copiar el enlace desde la dirección pública; localhost solo funciona en el equipo que ejecuta el servidor.

## Selecciones compartidas

Los presets usan enlaces como `#p1=race-2`, que conservan también el nombre de la carrera y la pista sugerida. Sin fragmento se muestra la elección inicial entre los presets y Personalizada. Los enlaces personalizados existentes siguen funcionando.

El fragmento `#c1=00000000` representa la primera partida recomendada. Cada dígito identifica una carta estable del color rojo, naranja, amarillo, verde, azul, morado, café y blanco, en ese orden. `_` indica una elección pendiente.

Las partidas con Fowl Play usan `#c2=` con diez dígitos: los ocho colores anteriores (códigos 0–8; 7 y 8 son las cartas de la expansión) seguidos de rosa y turquesa (0–6). No cambiar los códigos existentes ni el orden: rompería enlaces guardados. No se necesitan cuentas ni servidor de datos.

## Fuentes

Las 56 cartas proceden de `Cubitos_Traduccion_cartas.pdf`. El reglamento original aporta la primera partida (p. 6), los momentos de activación (p. 9) y aclaraciones (pp. 14–17). Se mantienen los nombres originales para reconocer las cartas físicas.

### Fowl Play

No existe hoja traducida de la expansión. Las 30 cartas de `src/data/fowl-play-cards.json` son una transcripción de las fotografías de `fowl_play_cards_images/` (`originalText`, en inglés) y una traducción propia, no oficial (`text`, `summary`). Sus consultas combinan las aclaraciones del reglamento de Fowl Play (pp. 1 y 4) con las reglas del juego base, y la vista de detalle muestra el texto original. El símbolo «+ tirar» de varias cartas no está definido en el reglamento: se interpreta como las tiradas adicionales de Dugout y cada consulta afectada lo indica. La carta «Fowl Being» aparece como «Foul Being» en la p. 3; se usa el nombre impreso.

### Consultas

Las 56 consultas en `src/data/consultations.json` integran las aclaraciones del manual (fuente principal) con los efectos traducidos (fuente secundaria), sin duplicar ambos textos. Incluyen procedimientos, condiciones, pérdidas obligatorias y ejemplos pertinentes. Cada entrada registra las páginas de las fuentes y las decisiones ante discrepancias. `providedText` conserva la transcripción suministrada, separada de la consulta redactada.

Para regenerar las 86 consultas después de extraer las cartas: `python scripts/compose_consultations.py`. Este script contiene la redacción revisada de cada carta; no realiza una combinación automática de textos. Deben revisarse los cambios de reglas contra las páginas originales antes de editarlo.

Los iconos se extraen de los PDF con `python scripts/extract_icons.py Cubitos_BaseGame_Rulebook-lowrez.pdf Cubitos_FowlPlay_Rulebook-v4-0.pdf`. Los emblemas rosa y turquesa provienen de la p. 2 de Fowl Play, impresos en blanco, y se recolorean en negro como los del juego base.

Los recursos originales están organizados en `assets/branding` y `assets/dice`. El manifiesto registra PDF, página y recorte. Las ilustraciones representan el dado del color, no una reproducción de cada carta. Para regenerar el contenido: instalar PyMuPDF y ejecutar `python scripts/extract_content.py` con ambos PDF en la raíz. Revisar cualquier cambio antes de modificar códigos publicados.

## Validación

`npm test` comprueba selección, códigos y enlaces. Para pruebas de navegador: `npm install`, instalar Chrome y ejecutar `npm run test:e2e`. Si el puerto 5174 está ocupado por otro servidor, usar otro: `PORT=5187 npm run test:e2e`. La aplicación utiliza módulos pequeños y un registro de acciones en lugar de cadenas de condiciones para despachar eventos.
