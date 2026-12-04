// src/dividirPdf.js
// Divide un PDF en partes que quepan en una función de Vercel (≈ 4.5 MB como
// máximo por petición). Un PDF chico se manda entero, sin tocarlo.

export const LIMITE_PARTE = 3.5 * 1024 * 1024; // margen bajo el tope de api/subir.js

// Devuelve un arreglo de Uint8Array, cada uno un PDF válido de menos de LIMITE_PARTE.
export async function dividirPdf(bytes, limite = LIMITE_PARTE) {
  if (bytes.byteLength <= limite) return [new Uint8Array(bytes)];

  // pdf-lib solo se descarga cuando hace falta (PDF grandes).
  const { PDFDocument } = await import('pdf-lib');
  const original = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const totalPaginas = original.getPageCount();

  const crearParte = async (desde, hasta) => {
    const parte = await PDFDocument.create();
    const indices = Array.from({ length: hasta - desde }, (_, i) => desde + i);
    const paginas = await parte.copyPages(original, indices);
    paginas.forEach(p => parte.addPage(p));
    return parte.save();
  };

  // Divide un rango de páginas a la mitad hasta que cada parte quepa.
  const partir = async (desde, hasta) => {
    const parte = await crearParte(desde, hasta);
    if (parte.byteLength <= limite) return [parte];
    if (hasta - desde === 1) {
      throw new Error(`La página ${desde + 1} del PDF pesa demasiado (más de ${(limite / 1048576).toFixed(1)} MB). Comprime las imágenes del documento e intenta de nuevo.`);
    }
    const mitad = Math.floor((desde + hasta) / 2);
    return [...await partir(desde, mitad), ...await partir(mitad, hasta)];
  };

  // Primer intento: grupos de páginas parejos según el tamaño total.
  const grupos = Math.ceil(bytes.byteLength / limite);
  const porGrupo = Math.ceil(totalPaginas / grupos);
  const partes = [];
  for (let desde = 0; desde < totalPaginas; desde += porGrupo) {
    partes.push(...await partir(desde, Math.min(desde + porGrupo, totalPaginas)));
  }
  return partes;
}
