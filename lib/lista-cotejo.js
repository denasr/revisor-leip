// lib/lista-cotejo.js
// Lista de Cotejo oficial y prompts. La usan la interfaz (src/App.jsx) y el
// servidor (api/analizar.js). Los prompts se arman SOLO en el servidor.

// ─────────────────────────────────────────────
// LISTA DE COTEJO COMPLETA
// ─────────────────────────────────────────────
export const CHECKLIST = [
  { id: 1,  seccion: "CRITERIOS EDITORIALES",       criterio: "Fuente Arial número 11, o Times New Roman 12 en todo el documento" },
  { id: 2,  seccion: "CRITERIOS EDITORIALES",       criterio: "Interlineado de 1.5 en todo el documento incluidas las referencias excepto en portada y portadilla, así como dentro de las tablas donde el interlineado es sencillo de 1.0" },
  { id: 3,  seccion: "CRITERIOS EDITORIALES",       criterio: "Todo el texto justificado, incluyendo referencias, excepto en portada, portadilla y en Títulos Nivel 1 " },
  { id: 4,  seccion: "CRITERIOS EDITORIALES",       criterio: "Márgenes de 2.54 cm en los cuatro lados de la página" },
  { id: 5,  seccion: "CRITERIOS EDITORIALES",       criterio: "Número de página sencillo sin adornos en la esquina superior derecha o en la esquina inferior derecha" },
  { id: 6,  seccion: "PORTADA Y PORTADILLA",        criterio: "Logo UPN arriba a la derecha y logo SEDUZAC a la izquierda" },
  { id: 7,  seccion: "PORTADA Y PORTADILLA",        criterio: "Todos los datos de la portada y portadilla centrados" },
  { id: 8,  seccion: "PORTADA Y PORTADILLA",        criterio: "Texto en negritas del número 12 (Times New Roman) o 11 (Arial)" },
  { id: 9,  seccion: "PORTADA Y PORTADILLA",        criterio: "Fecha en minúsculas al final de ambas páginas incluyendo el mes a excepción de la letra inicial de las otras dos palabras " },
  { id: 10, seccion: "PORTADA Y PORTADILLA",        criterio: "No usar líneas como márgenes ni adornos en la portada" },
  { id: 11, seccion: "INTRODUCCIÓN",                criterio: "Presenta el tema central del proyecto y contextualiza la problemática a intervenir" },
  { id: 12, seccion: "INTRODUCCIÓN",                criterio: "Define el concepto, fenómeno, tema o problemática principal de estudio, así como los propósitos" },
  { id: 13, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Desarrolla el contexto externo: comunidad o municipio donde se ubica la institución (geográfico, económico, social, cultural y educativo) con citas APA" },
  { id: 14, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Desarrolla el contexto interno (escuela): breve historia, fundación y descripción general con datos cuantitativos verificables (docentes, alumnos, grupos, infraestructura)" },
  { id: 15, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Describe al grupo participante: grado, grupo, turno y composición por sexo o edad" },
  { id: 16, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Enuncia con claridad la problemática detectada en el grupo" },
  { id: 17, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Describe técnicas e instrumentos de recolección de información congruentes con el enfoque cualitativo (cuestionarios, entrevistas, encuestas, diarios de campo)" },
  { id: 18, seccion: "CAP. I — DIAGNÓSTICO",        criterio: "Especifica los autores y las teorías que sustentarán el proyecto" },
  { id: 19, seccion: "CAP. II — PLANTEAMIENTO",     criterio: "Problematiza el fenómeno desde al menos cuatro niveles: internacional, nacional, estatal e institucional, con datos y fuentes APA en cada nivel" },
  { id: 20, seccion: "CAP. II — PLANTEAMIENTO",     criterio: "Formula explícitamente el problema de investigación mediante una pregunta clara con los seis elementos requeridos" },
  { id: 21, seccion: "CAP. II — PLANTEAMIENTO",     criterio: "Enuncia un propósito general coherente con la pregunta de investigación y propósitos específicos alineados con él" },
  { id: 22, seccion: "CAP. II — PLANTEAMIENTO",     criterio: "Incluye una justificación que argumenta la pertinencia educativa, relevancia pedagógica, viabilidad, beneficios e impacto del proyecto" },
  { id: 23, seccion: "CAP. II — PLANTEAMIENTO",     criterio: "Realiza los supuestos hipotéticos por cada uno de los propósitos específicos" },
  { id: 24, seccion: "CAP. III — MARCO TEÓRICO",    criterio: "Organiza la estructura del marco teórico en apartados y subapartados temáticos jerarquizados" },
  { id: 25, seccion: "CAP. III — MARCO TEÓRICO",    criterio: "Desarrolla los títulos y subtítulos con párrafos de al menos 4 renglones" },
  { id: 26, seccion: "CAP. III — MARCO TEÓRICO",    criterio: "Cita a los autores siguiendo el sistema de referencia APA séptima edición de manera consistente" },
  { id: 27, seccion: "CAP. IV — DESARROLLO",        criterio: "Define qué se entiende por investigación-acción con apoyo de autores y citas APA séptima edición" },
  { id: 28, seccion: "CAP. IV — DESARROLLO",        criterio: "Presenta una descripción sintética de la intervención y explica cómo puede solucionar o mitigar la problemática detectada" },
  { id: 29, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Presenta al menos tres estrategias de intervención, cada una con un nombre que la identifica" },
  { id: 30, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Cada estrategia especifica: problemática concreta que aborda, tiempo destinado (frecuencia y duración), y lugar de desarrollo" },
  { id: 31, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Cada estrategia enuncia el aprendizaje esperado o PDA en los participantes" },
  { id: 32, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Cada estrategia presenta una justificación argumentada y detalla el desarrollo en secuencia lógica (inicio, desarrollo y cierre)" },
  { id: 33, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Cada estrategia enumera los recursos utilizados y define cómo será evaluada (con instrumento integrado)" },
  { id: 34, seccion: "ESTRATEGIAS DE INTERVENCIÓN", criterio: "Se presentan los resultados mediante gráficas y análisis cuantitativo y cualitativo por estrategia, más un análisis global" },
  { id: 35, seccion: "CONCLUSIONES",                criterio: "Retoma la pregunta de investigación y presenta un resumen de los hallazgos principales" },
  { id: 36, seccion: "CONCLUSIONES",                criterio: "Explica cómo los hallazgos responden a la pregunta y cumplen los objetivos; reflexiona sobre limitaciones del estudio" },
  { id: 37, seccion: "CONCLUSIONES",                criterio: "Señala implicaciones de los hallazgos y ofrece recomendaciones para futuras investigaciones o aplicaciones prácticas" },
  { id: 38, seccion: "CONCLUSIONES",                criterio: "Termina con una declaración que resume la importancia del trabajo y su contribución al conocimiento" },
  { id: 39, seccion: "REFERENCIAS Y ANEXOS",        criterio: "Listado completo de referencias en formato APA 7ª edición con sangría francesa, interlineado 1.5 y texto justificado" },
  { id: 40, seccion: "REFERENCIAS Y ANEXOS",        criterio: "El número total de referencias es igual o mayor a 50 y las referencias están ordenadas alfabéticamente" },
  { id: 41, seccion: "REFERENCIAS Y ANEXOS",        criterio: "Se incluye el apartado de Anexos (Título 1) con los anexos desglosados por número (Anexo 1, Anexo 2, etc.)" },
  { id: 42, seccion: "ACCESORIOS — PÁRRAFOS",       criterio: "Sangría en el primer renglón de cada párrafo de 1.27 cm (excepto en los párrafos de títulos nivel 4)" },
  { id: 43, seccion: "ACCESORIOS — PÁRRAFOS",       criterio: "Párrafos no menores de tres renglones ni mayores de 15 renglones; punto al final de cada párrafo" },
  { id: 44, seccion: "ACCESORIOS — TABLAS Y FIGURAS", criterio: "Número de tabla/figura en negrita (esquina superior izquierda, sin punto); título en cursiva (Letra Capital) en el renglón siguiente, a excepción de las estrategiaslas" },
  { id: 45, seccion: "ACCESORIOS — TABLAS Y FIGURAS", criterio: "Nota al pie debajo de la tabla/figura con información de la fuente; tabla/figura centrada en la página" },
  { id: 46, seccion: "ACCESORIOS — TABLAS Y FIGURAS", criterio: "Diseño de tablas preferentemente sin líneas verticales excepto en las estrategias donde las tablas si llevan líneas verticales y horizontales" },
  { id: 47, seccion: "ACCESORIOS — TÍTULOS",        criterio: "Títulos y subtítulos en negrita con numeración lógica progresiva; sin títulos huérfanos" },
  { id: 48, seccion: "ACCESORIOS — TÍTULOS",        criterio: "Nivel 1: Centrado, Negrita, Letra Capital, sin numeración. Nivel 2: Izquierda, Negrita, Letra Capital, numeración 1.1." },
  { id: 49, seccion: "ACCESORIOS — TÍTULOS",        criterio: "Nivel 3: Izquierda, Negrita Cursiva, Letra Capital, numeración 1.1.1. Nivel 4: Sangría, Negrita, Letra Capital, punto final. Nivel 5: Sangría, Negrita Cursiva, punto final. No verificar el Nivel 5 si no está presente" },
  { id: 50, seccion: "CITAS APA 7ª — EN TEXTO",     criterio: "Citas textuales <40 palabras: narrativas (Autor dentro del texto, año entre paréntesis, 'cita', página entre paréntesis) y parentéticas ('cita', Autor, año, y página al final de la cita entre paréntesis) correctamente aplicadas" },
  { id: 51, seccion: "CITAS APA 7ª — EN TEXTO",     criterio: "Citas textuales >40 palabras: párrafo aparte con sangría, sin comillas, con referencia (Autor, año, página) correctamente aplicadas" },
  { id: 52, seccion: "CITAS APA 7ª — EN TEXTO",     criterio: "Paráfrasis narrativas y parentéticas: en citas narrativas el Autor va dentro del texto, año entre paréntesis, se integran correctamente; en citas parentéticas solo el primer apellido del autor y página, ambos entre paréntesis" },
];

export const SECCIONES = [...new Set(CHECKLIST.map(c => c.seccion))];
export const TOTAL = CHECKLIST.length;

// ─────────────────────────────────────────────
// PROMPTS
// ─────────────────────────────────────────────
export const buildPrompt1 = () => `
Eres un evaluador académico experto en proyectos LEIP (investigación-acción cualitativa) de la UPN.
Analiza el documento contra estos ${TOTAL} criterios. Tono FORMATIVO y empático, nunca punitivo.

CRITERIOS (evalúa TODOS, no omitas ninguno):
${CHECKLIST.map(c => `[${c.id}][${c.seccion}] ${c.criterio}`).join('\n')}

REGLAS:
- Estado por criterio: "Cumplido", "Parcial", "No cumplido" o "No encontrado"
- Porcentaje = ((Cumplidos×1 + Parciales×0.5) / ${TOTAL}) × 100, redondeado a entero
- Valoración: ≥80%→"Excelente", 60-79%→"Suficiente", <60%→"Requiere mejora"
- observacion: máx. 15 palabras por criterio (MUY BREVE)

Devuelve SOLO JSON válido, sin markdown:
{
  "resumen": {
    "porcentaje": número,
    "cumplidos": número,
    "parciales": número,
    "noCumplidos": número,
    "noEncontrados": número,
    "valoracion": "Excelente|Suficiente|Requiere mejora",
    "comentarioGeneral": "2-3 oraciones sobre calidad global."
  },
  "criterios": [
    { "id": número, "seccion": "sección", "criterio": "texto breve", "estado": "estado", "observacion": "breve" }
  ]
}`;

export const buildPrompt2 = (criteriosNoCumplidos) => `
Eres evaluador académico LEIP. Genera entre 3 y 6 recomendaciones prioritarias, concretas y formativas
basándote en estos criterios con problemas:

${criteriosNoCumplidos.map(c => `- [${c.seccion}] ${c.criterio}: ${c.estado}. ${c.observacion}`).join('\n')}

Devuelve SOLO JSON válido sin markdown:
[
  {
    "aspecto": "Nombre del aspecto (máx. 8 palabras)",
    "importancia": "Por qué es metodológicamente relevante (1 oración)",
    "accion": "Cómo mejorarlo concretamente (1-2 oraciones)"
  }
]`;
