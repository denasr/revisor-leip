// src/formatoDocx.js
// Revisión de formato de un Word (.docx) medida directamente en el archivo,
// sin IA. Corre en el navegador del estudiante (gratis, sin enviar nada).
//
// Mide los criterios de la Lista de Cotejo que se pueden verificar con
// exactitud: 1 fuente, 2 interlineado, 3 justificado, 4 márgenes,
// 5 número de página, 40 referencias (≥ 50 y en orden) y 42 sangría.
// Lo demás (contenido, citas, portada, títulos) lo sigue evaluando Claude.
//
// A diferencia de una lectura simple, aquí el formato se resuelve como lo
// hace Word: formato directo → estilo del párrafo (y sus estilos base) →
// valores predeterminados del documento → fuentes del tema.

import { unzipSync, strFromU8 } from "fflate";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const TWIPS_POR_CM = 566.93;

export const IDS_MEDIDOS = [1, 2, 3, 4, 5, 40, 42];

// ── Utilidades XML ──────────────────────────────────────────────
const attr = (el, nombre) => el?.getAttributeNS(W, nombre) || el?.getAttribute(`w:${nombre}`) || null;
const hijos = (el, nombre) => {
  const r = [];
  for (let n = el?.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1 && n.namespaceURI === W && n.localName === nombre) r.push(n);
  }
  return r;
};
const hijo = (el, nombre) => hijos(el, nombre)[0] ?? null;
const todos = (el, nombre) => Array.from(el.getElementsByTagNameNS(W, nombre));
const ancestro = (el, nombre) => {
  for (let n = el.parentNode; n; n = n.parentNode) {
    if (n.nodeType === 1 && n.namespaceURI === W && n.localName === nombre) return n;
  }
  return null;
};

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const cm = (twips) => (twips / TWIPS_POR_CM).toFixed(2);

// ── Lectura del documento ───────────────────────────────────────
function leerXml(archivos, ruta, parser) {
  const datos = archivos[ruta];
  return datos ? parser.parseFromString(strFromU8(datos), "application/xml") : null;
}

function cargarEstilos(xmlEstilos, xmlTema) {
  const estilos = new Map();
  let parrafoPorDefecto = null;
  const defP = xmlEstilos ? todos(xmlEstilos, "pPrDefault")[0] : null;
  const defR = xmlEstilos ? todos(xmlEstilos, "rPrDefault")[0] : null;

  if (xmlEstilos) {
    for (const s of todos(xmlEstilos, "style")) {
      const id = attr(s, "styleId");
      estilos.set(id, {
        tipo: attr(s, "type"),
        nombre: (attr(hijo(s, "name"), "val") || id || "").toLowerCase(),
        base: attr(hijo(s, "basedOn"), "val"),
        pPr: hijo(s, "pPr"),
        rPr: hijo(s, "rPr"),
      });
      if (attr(s, "type") === "paragraph" && attr(s, "default") === "1") {
        parrafoPorDefecto = id;
      }
    }
  }

  // Fuentes del tema (cuando el estilo dice "fuente del tema" en lugar de un nombre)
  const tema = { mayor: null, menor: null };
  if (xmlTema) {
    const latina = (nombre) => xmlTema.getElementsByTagNameNS(A, nombre)[0]?.getElementsByTagNameNS(A, "latin")[0]?.getAttribute("typeface") || null;
    tema.mayor = latina("majorFont");
    tema.menor = latina("minorFont");
  }

  // Cadena de un estilo: él mismo y sus estilos base
  const cadena = (id) => {
    const r = [];
    const vistos = new Set();
    while (id && estilos.has(id) && !vistos.has(id)) {
      vistos.add(id);
      const e = estilos.get(id);
      r.push(e);
      id = e.base;
    }
    return r;
  };

  return {
    estilos, tema, cadena,
    parrafoPorDefecto,
    defPPr: hijo(defP, "pPr"),
    defRPr: hijo(defR, "rPr"),
  };
}

// Primer elemento de la lista de niveles que cumple la condición
const primero = (niveles, nombre, condicion = () => true) => {
  for (const nivel of niveles) {
    const el = hijo(nivel, nombre);
    if (el && condicion(el)) return el;
  }
  return null;
};

function analizarParrafo(p, est) {
  const pPr = hijo(p, "pPr");
  const idEstilo = attr(hijo(pPr, "pStyle"), "val") || est.parrafoPorDefecto;
  const cadenaEstilo = est.cadena(idEstilo);
  const nivelesP = [pPr, ...cadenaEstilo.map(e => e.pPr), est.defPPr].filter(Boolean);
  const nombreEstilo = cadenaEstilo[0]?.nombre ?? "";

  const texto = todos(p, "t").filter(t => ancestro(t, "p") === p).map(t => t.textContent).join("").replace(/\s+/g, " ").trim();

  const outline = attr(primero(nivelesP, "outlineLvl"), "val");
  const mNombre = nombreEstilo.match(/^(heading|t[ií]tulo)\s*(\d)/);
  const nivelTitulo = outline != null && Number(outline) < 9 ? Number(outline) + 1 : mNombre ? Number(mNombre[2]) : 0;

  const jc = attr(primero(nivelesP, "jc"), "val") || "left";
  const spacing = primero(nivelesP, "spacing", el => attr(el, "line") != null);
  const regla = attr(spacing, "lineRule") || "auto";
  const linea = spacing ? Number(attr(spacing, "line")) : 240;
  const interlineado = regla === "auto" ? linea / 240 : null; // null = exacto/mínimo en puntos

  const ind = primero(nivelesP, "ind", el => ["firstLine", "hanging", "left", "start"].some(a => attr(el, a) != null));
  const primeraLinea = Number(attr(ind, "firstLine") || 0) - Number(attr(ind, "hanging") || 0);
  const izquierda = Number(attr(ind, "left") || attr(ind, "start") || 0);

  // Fuente y tamaño de cada fragmento de texto
  const nivelesRParrafo = [...cadenaEstilo.map(e => e.rPr), est.defRPr];
  const fragmentos = todos(p, "r").filter(r => ancestro(r, "p") === p).map(r => {
    const rPr = hijo(r, "rPr");
    const cadenaCaracter = est.cadena(attr(hijo(rPr, "rStyle"), "val")).map(e => e.rPr);
    const niveles = [rPr, ...cadenaCaracter, ...nivelesRParrafo].filter(Boolean);
    const fuentes = primero(niveles, "rFonts", el => attr(el, "ascii") || attr(el, "asciiTheme"));
    let fuente = attr(fuentes, "ascii");
    if (!fuente) {
      const t = attr(fuentes, "asciiTheme") || "";
      fuente = t.startsWith("major") ? est.tema.mayor : est.tema.menor;
    }
    const sz = attr(primero(niveles, "sz"), "val");
    const largo = todos(r, "t").map(t => t.textContent).join("").trim().length;
    return { fuente: fuente || "Calibri", puntos: sz ? Number(sz) / 2 : 10, largo };
  }).filter(f => f.largo > 0);

  // ¿El párrafo empieza con un tabulador? (muchos estudiantes hacen así la sangría)
  let empiezaConTab = false;
  busqueda: for (const r of todos(p, "r").filter(r => ancestro(r, "p") === p)) {
    for (let n = r.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 1 || n.namespaceURI !== W) continue;
      if (n.localName === "tab") { empiezaConTab = true; break busqueda; }
      if (n.localName === "t" && n.textContent.trim()) break busqueda;
    }
  }

  return {
    texto, nivelTitulo, jc, interlineado, primeraLinea, izquierda, fragmentos, empiezaConTab,
    estilo: nombreEstilo,
    lista: !!primero([pPr], "numPr") || /list|lista|vi[ñn]eta/.test(nombreEstilo),
    enTabla: !!ancestro(p, "tbl"),
    enCuadro: !!ancestro(p, "txbxContent"),
  };
}

// ── Criterios ──────────────────────────────────────────────────
const resultado = (id, estado, observacion) => ({ id, estado, observacion, medido: true });

function porProporcion(id, ok, total, umbralCumple, umbralParcial, describir) {
  const p = ok / total;
  const estado = p >= umbralCumple ? "Cumplido" : p >= umbralParcial ? "Parcial" : "No cumplido";
  return resultado(id, estado, describir(pct(ok, total)));
}

const normalizar = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, "").trim();

// "Pérez, J. y López, M. (2019). Título…" → "Pérez, J. y López, M. (2019)".
// Sin año entre paréntesis, los primeros 40 caracteres.
function etiquetaReferencia(texto) {
  const t = texto.replace(/\s+/g, " ").trim();
  const conAnio = t.match(/^(.{1,80}?\(\s*(?:\d{4}[a-z]?|s\.\s?f\.)[^)]{0,20}\))/i);
  if (conAnio) return conAnio[1];
  return t.length > 40 ? t.slice(0, 40).trimEnd() + "…" : t;
}

export function revisarFormatoDocx(buffer, parser = new DOMParser()) {
  const archivos = unzipSync(new Uint8Array(buffer), { filter: f => f.name.startsWith("word/") });
  const documento = leerXml(archivos, "word/document.xml", parser);
  if (!documento) throw new Error("El archivo no parece un Word (.docx) válido.");
  const est = cargarEstilos(leerXml(archivos, "word/styles.xml", parser), leerXml(archivos, "word/theme/theme1.xml", parser));

  const parrafos = todos(documento, "p").map(p => analizarParrafo(p, est)).filter(p => p.texto && !p.enCuadro);
  parrafos.forEach((p, i) => { p.indice = i; });
  const resultados = [];

  // Cuerpo: desde el primer título, sin títulos, índices, tablas ni pies de figura,
  // y solo párrafos de verdad (al menos ~una línea de texto).
  const primerTitulo = parrafos.findIndex(p => p.nivelTitulo > 0 && !/^(toc|tdc)/.test(p.estilo));
  const inicio = primerTitulo >= 0 ? primerTitulo : Math.min(20, Math.floor(parrafos.length / 10));
  const iRef = parrafos.findIndex((p, i) => i >= inicio && /^(referencias( bibliograficas)?|bibliografia)$/.test(normalizar(p.texto)));
  const cuerpo = parrafos.slice(inicio).filter(p =>
    !p.enTabla && p.nivelTitulo === 0 && p.texto.length >= 80 &&
    !/^(toc|tdc|caption|descripci|table of|tabla de)/.test(p.estilo));

  // Criterio 1: fuente (por cantidad de texto)
  const porFuente = new Map();
  let totalCar = 0;
  for (const p of cuerpo) for (const f of p.fragmentos) {
    const clave = `${f.fuente}|${f.puntos}`;
    porFuente.set(clave, (porFuente.get(clave) ?? 0) + f.largo);
    totalCar += f.largo;
  }
  if (totalCar > 0) {
    const [clave, cant] = [...porFuente].sort((a, b) => b[1] - a[1])[0];
    const [fuente, puntos] = clave.split("|");
    const valida = (f, pt) => (/^arial$/i.test(f) && Number(pt) === 11) || (/^times new roman$/i.test(f) && Number(pt) === 12);
    const okCar = [...porFuente].filter(([k]) => valida(...k.split("|"))).reduce((s, [, n]) => s + n, 0);
    const descr = `${fuente} ${puntos} pt en el ${pct(cant, totalCar)} % del texto`;
    if (valida(fuente, puntos)) {
      resultados.push(porProporcion(1, okCar, totalCar, 0.9, 0.6, p => p >= 90 ? `Medido en el Word: ${descr}.` : `Medido en el Word: ${descr}; el ${100 - p} % usa otra fuente o tamaño.`));
    } else {
      resultados.push(resultado(1, okCar / totalCar >= 0.6 ? "Parcial" : "No cumplido", `Medido en el Word: ${descr}. Se pide Arial 11 o Times New Roman 12.`));
    }
  }

  // Criterio 2: interlineado 1.5 (cuerpo y referencias; tablas y portada excluidas)
  if (cuerpo.length) {
    const ok = cuerpo.filter(p => p.interlineado != null && Math.abs(p.interlineado - 1.5) < 0.05).length;
    const valores = new Map();
    for (const p of cuerpo) {
      const k = p.interlineado == null ? "exacto" : p.interlineado.toFixed(2).replace(/0$/, "");
      valores.set(k, (valores.get(k) ?? 0) + 1);
    }
    const masComun = [...valores].sort((a, b) => b[1] - a[1])[0][0];
    resultados.push(porProporcion(2, ok, cuerpo.length, 0.9, 0.6, p =>
      `Medido en el Word: interlineado 1.5 en el ${p} % de los párrafos` + (p < 90 ? ` (el más usado es ${masComun === "exacto" ? "un valor fijo en puntos" : masComun}).` : ".")));
  }

  // Criterio 3: justificado
  if (cuerpo.length) {
    const ok = cuerpo.filter(p => ["both", "distribute"].includes(p.jc)).length;
    resultados.push(porProporcion(3, ok, cuerpo.length, 0.9, 0.6, p => `Medido en el Word: el ${p} % de los párrafos está justificado.`));
  }

  // Criterio 4: márgenes de 2.54 cm en todas las secciones
  const margenes = todos(documento, "pgMar").map(m => ["top", "bottom", "left", "right"].map(l => Math.abs(Number(attr(m, l) || 0))));
  if (margenes.length) {
    // 2.54 cm = 1440 twips; se tolera ±0.02 cm (2.50 cm es un error común de plantilla)
    const malas = margenes.filter(ms => ms.some(t => Math.abs(t - 1440) > 12));
    const [sup, inf, izq, der] = (malas[0] ?? margenes[0]).map(cm);
    resultados.push(resultado(4, malas.length === 0 ? "Cumplido" : "No cumplido",
      `Medido en el Word: superior ${sup}, inferior ${inf}, izquierdo ${izq}, derecho ${der} cm` +
      (malas.length === 0 ? "." : margenes.length > 1 ? ` (en ${malas.length} de ${margenes.length} secciones). Se piden 2.54 cm.` : ". Se piden 2.54 cm.")));
  }

  // Criterio 5: número de página en encabezado o pie, a la derecha
  const camposPagina = [];
  for (const ruta of Object.keys(archivos).filter(r => /^word\/(header|footer)\d*\.xml$/.test(r))) {
    const xml = leerXml(archivos, ruta, parser);
    for (const p of todos(xml, "p")) {
      const instr = [...todos(p, "instrText").map(n => n.textContent), ...todos(p, "fldSimple").map(n => attr(n, "instr") || "")].join(" ");
      if (/\bPAGE\b/.test(instr)) camposPagina.push(analizarParrafo(p, est).jc);
    }
  }
  if (camposPagina.length === 0) {
    resultados.push(resultado(5, "No cumplido", "Medido en el Word: no hay número de página en el encabezado ni en el pie."));
  } else if (camposPagina.some(jc => ["right", "end"].includes(jc))) {
    resultados.push(resultado(5, "Cumplido", "Medido en el Word: número de página alineado a la derecha."));
  } else {
    resultados.push(resultado(5, "Parcial", "Medido en el Word: hay número de página, pero no está alineado a la derecha."));
  }

  // Criterio 40: al menos 50 referencias y en orden alfabético
  if (iRef >= 0) {
    const siguiente = parrafos.findIndex((p, i) => i > iRef && p.nivelTitulo > 0 && p.nivelTitulo <= Math.max(1, parrafos[iRef].nivelTitulo || 1));
    const refs = parrafos.slice(iRef + 1, siguiente < 0 ? undefined : siguiente).filter(p => !p.enTabla && p.texto.length >= 25);
    // Con el año en la clave: en APA, un mismo autor va de la obra más antigua a la más reciente.
    const claves = refs.map(p => p.texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 30));
    const fueraDeOrden = claves.flatMap((c, i) => (i > 0 && c.localeCompare(claves[i - 1], "es") < 0 ? [i] : []));
    const desordenadas = fueraDeOrden.length;
    const ordenOk = desordenadas <= 1;
    const cantidadOk = refs.length >= 50;
    // Nombra las referencias fuera de lugar para que el estudiante no tenga que buscarlas.
    const MAX_EJEMPLOS = 3;
    const ejemplos = fueraDeOrden.slice(0, MAX_EJEMPLOS)
      .map(i => `«${etiquetaReferencia(refs[i].texto)}» debería ir antes de «${etiquetaReferencia(refs[i - 1].texto)}»`);
    const detalle = !desordenadas ? "en orden alfabético."
      : `${desordenadas} fuera de orden alfabético: ${ejemplos.join("; ")}` +
        (desordenadas > MAX_EJEMPLOS ? ` (y ${desordenadas - MAX_EJEMPLOS} más).` : ".");
    resultados.push(resultado(40,
      cantidadOk && ordenOk ? "Cumplido" : cantidadOk || ordenOk ? "Parcial" : "No cumplido",
      `Medido en el Word: ${refs.length} referencias${cantidadOk ? "" : " (se piden al menos 50)"}; ${detalle}`));
  }

  // Criterio 42: sangría de 1.27 cm en la primera línea
  // (sin citas en bloque, listas ni referencias, que llevan sangría francesa)
  const conSangria = cuerpo.filter(p => !p.lista && !(p.izquierda >= 567 && p.primeraLinea <= 0) &&
    (iRef < 0 || p.indice < iRef));
  if (conSangria.length) {
    const conFormato = conSangria.filter(p => Math.abs(p.primeraLinea / TWIPS_POR_CM - 1.27) <= 0.15).length;
    const conTab = conSangria.filter(p => Math.abs(p.primeraLinea) < 57 && p.empiezaConTab).length;
    const nota = conTab ? ` (${conTab} ${conTab === 1 ? "hecha" : "hechas"} con tabulador; es mejor usar Formato › Párrafo › Sangría especial › Primera línea)` : "";
    resultados.push(porProporcion(42, conFormato + conTab, conSangria.length, 0.9, 0.6, p => `Medido en el Word: el ${p} % de los párrafos tiene sangría de primera línea${nota}.`));
  }

  return resultados;
}
