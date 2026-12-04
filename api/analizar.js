// api/analizar.js
// Analiza un proyecto LEIP con Claude. El servidor arma la petición completa
// (modelo, instrucciones, límite de respuesta): el navegador solo envía el
// documento. Así nadie puede usar esta función para otras consultas con
// nuestra API key.
//
// Peticiones aceptadas (POST, JSON):
//   { paso: "criterios", fuente: { tipo: "pdf", fileIds: ["file_..."] } }
//   { paso: "criterios", fuente: { tipo: "texto", nombre, texto } }
//   { paso: "recomendaciones", problematicos: [{ id, estado, observacion }] }
// Respuesta: { texto } con el JSON que devolvió Claude, o { error }.

import Anthropic from '@anthropic-ai/sdk';
import { CHECKLIST, buildPrompt1, buildPrompt2 } from '../lib/lista-cotejo.js';

const MODELO = 'claude-sonnet-5-5';
// Si Claude rechaza la petición por sus filtros de seguridad (casi nunca con
// un trabajo académico), la API la repite sola con el modelo de respaldo.
const RESPALDO = { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };

const MAX_ARCHIVOS = 12;          // partes de un PDF (ver api/subir.js)
const MAX_CARACTERES = 1_500_000; // texto de .docx/.md/.txt o pegado
const ESTADOS = new Set(['Cumplido', 'Parcial', 'No cumplido', 'No encontrado']);
const CRITERIO_POR_ID = new Map(CHECKLIST.map(c => [c.id, c]));

class ErrorDePeticion extends Error {}

const client = new Anthropic({ maxRetries: 3 });

function contenidoCriterios(fuente) {
  const instruccion = 'Analiza este proyecto LEIP y devuelve el JSON solicitado con resumen y criterios.';

  if (fuente?.tipo === 'pdf') {
    const ids = fuente.fileIds;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_ARCHIVOS
        || !ids.every(id => typeof id === 'string' && /^file_[A-Za-z0-9]{8,64}$/.test(id))) {
      throw new ErrorDePeticion('Archivo PDF no válido.');
    }
    const aviso = ids.length > 1
      ? `El PDF llega dividido en ${ids.length} partes consecutivas (en orden). Evalúalas como un solo documento. `
      : '';
    return [
      ...ids.map((file_id, i) => ({
        type: 'document',
        source: { type: 'file', file_id },
        ...(ids.length > 1 ? { title: `Parte ${i + 1} de ${ids.length}` } : {}),
      })),
      { type: 'text', text: aviso + instruccion },
    ];
  }

  if (fuente?.tipo === 'texto') {
    const texto = typeof fuente.texto === 'string' ? fuente.texto.trim() : '';
    const nombre = typeof fuente.nombre === 'string' ? fuente.nombre.slice(0, 200) : 'Proyecto sin título';
    if (texto.length < 100) throw new ErrorDePeticion('El texto es demasiado corto (mínimo 100 caracteres).');
    if (texto.length > MAX_CARACTERES) throw new ErrorDePeticion('El documento es demasiado largo para analizarlo.');
    return [{ type: 'text', text: `Proyecto: ${nombre}\n\n${texto}\n\n---\n${instruccion}` }];
  }

  throw new ErrorDePeticion('Falta el documento.');
}

// Reconstruye los criterios con problemas desde la Lista de Cotejo oficial:
// del navegador solo se aceptan el id, un estado válido y una observación corta.
function criteriosProblematicos(lista) {
  if (!Array.isArray(lista) || lista.length > CHECKLIST.length) {
    throw new ErrorDePeticion('Lista de criterios no válida.');
  }
  return lista
    .filter(c => CRITERIO_POR_ID.has(Number(c?.id)) && ESTADOS.has(c?.estado))
    .map(c => ({
      ...CRITERIO_POR_ID.get(Number(c.id)),
      estado: c.estado,
      observacion: typeof c.observacion === 'string' ? c.observacion.slice(0, 300) : '',
    }));
}

async function preguntarAClaude(system, content, maxTokens) {
  const respuesta = await client.beta.messages.create({
    model: MODELO,
    max_tokens: maxTokens,
    // Esfuerzo bajo: la revisión cabe en el límite de 300 s de Vercel.
    output_config: { effort: 'low' },
    system,
    messages: [{ role: 'user', content }],
    ...RESPALDO,
  });
  if (respuesta.stop_reason === 'refusal') {
    throw new Error('Claude no pudo revisar este documento. Intenta de nuevo o con otro formato.');
  }
  return respuesta.content.find(b => b.type === 'text')?.text ?? '';
}

async function borrarArchivos(ids) {
  await Promise.allSettled(ids.map(id => client.files.delete(id)));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'API key no configurada en el servidor.' });
  }

  const { paso, fuente, problematicos } = req.body ?? {};
  const fileIds = fuente?.tipo === 'pdf' && Array.isArray(fuente.fileIds) ? fuente.fileIds : [];

  try {
    let texto;
    if (paso === 'criterios') {
      texto = await preguntarAClaude(buildPrompt1(), contenidoCriterios(fuente), 16000);
    } else if (paso === 'recomendaciones') {
      texto = await preguntarAClaude(
        'Eres evaluador académico LEIP. Responde SOLO con JSON válido sin markdown.',
        [{ type: 'text', text: buildPrompt2(criteriosProblematicos(problematicos)) }],
        3000,
      );
    } else {
      throw new ErrorDePeticion('Paso no válido.');
    }
    return res.status(200).json({ texto });
  } catch (err) {
    if (err instanceof ErrorDePeticion) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[analizar]', err);
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: 'Límite de velocidad excedido. Espera un minuto e intenta de nuevo.' });
    }
    return res.status(500).json({ error: err instanceof Anthropic.APIError ? `Error de la API (${err.status}).` : err.message });
  } finally {
    // El PDF del estudiante no se queda guardado: se borra al terminar.
    // (Además expira solo en una hora, por si el borrado falla.)
    const validos = fileIds.slice(0, MAX_ARCHIVOS).filter(id => typeof id === 'string' && /^file_[A-Za-z0-9]{8,64}$/.test(id));
    if (validos.length) await borrarArchivos(validos);
  }
}
