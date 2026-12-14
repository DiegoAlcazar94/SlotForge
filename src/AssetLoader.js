// src/AssetLoader.js
// Carga real de las imágenes del juego para la pantalla de carga.
// Usa PIXI.Texture.from(), que guarda cada textura en la caché por su ruta:
// los sprites del juego que usan la misma ruta comparten esa textura, así que
// nada se descarga dos veces.

/**
 * @param {string[]} paths       rutas de las imágenes
 * @param {function} onProgress  recibe la fracción cargada (0..1)
 * @returns {Promise<void>}      se resuelve con todo cargado; se rechaza si alguna falla
 */
export function loadTextures(paths, onProgress = () => {}) {
  const bases = [...new Set(paths)].map(path => PIXI.Texture.from(path).baseTexture);

  return new Promise((resolve, reject) => {
    const update = () => {
      const loaded = bases.filter(b => b.valid).length;
      onProgress(loaded / bases.length);
      if (loaded === bases.length) resolve();
    };
    for (const base of bases) {
      if (base.valid) continue;
      base.once('loaded', update);
      base.once('error', () => reject(new Error(`No se pudo cargar ${base.resource?.url ?? 'una imagen'}`)));
    }
    update();
  });
}
