/** A 300 dpi A4 raster keeps the native preview and print layout identical. */
export function directoryPosterHTML(png: string) {
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(png)) throw Error("Invalid poster image.");
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:0}html,body{margin:0;padding:0;width:100%;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img alt="Boundary Cricket parent viewing poster" src="data:image/png;base64,${png}"></body></html>`;
}
