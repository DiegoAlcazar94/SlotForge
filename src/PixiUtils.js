// src/PixiUtils.js
// En PixiJS 7, quitar un objeto de la escena (removeChild / removeChildren) no
// libera nada: el renderer mantiene registradas la geometría de cada Graphics
// y la textura de cada Text hasta que se llama a destroy(). Estas funciones
// quitan Y destruyen, para no acumular memoria en la GPU.

/** Quita el objeto de su padre y lo destruye junto con sus hijos. */
export function destroyDisplayObject(obj) {
  if (!obj || obj.destroyed) return;
  obj.parent?.removeChild(obj);
  obj.destroy({ children: true });
}

/** Quita y destruye todos los hijos del contenedor (el contenedor se conserva). */
export function destroyChildren(container) {
  for (const child of container.removeChildren()) {
    child.destroy({ children: true });
  }
}

/**
 * Rectángulo para fondos y destellos a pantalla completa. Se dibuja mucho mayor que
 * el diseño para que cubra la pantalla en horizontal y en vertical, aunque su
 * contenedor esté movido o escalado.
 */
export function drawFullScreenRect(graphics, width, height) {
  const M = 1600;
  return graphics.drawRect(-M, -M, width + 2 * M, height + 2 * M);
}
