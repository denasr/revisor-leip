// api/subir.js
// Recibe un PDF (o una parte de él) y lo sube a la Files API de Anthropic.
// Devuelve { fileId } para usarlo después en api/analizar.js.
//
// Vercel no deja que una función reciba más de ~4.5 MB, así que el navegador
// divide los PDF grandes en partes más chicas (ver src/dividirPdf.js) y las
// manda aquí una por una, como bytes (no base64, que pesa un tercio más).
//
// Los archivos expiran solos en una hora y api/analizar.js los borra al terminar.

import Anthropic, { toFile } from '@anthropic-ai/sdk';

const MAX_BYTES = 4 * 1024 * 1024;
const client = new Anthropic({ maxRetries: 3 });

// El cuerpo se lee a mano (sin que Vercel lo interprete) para recibir bytes.
async function leerCuerpo(req) {
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > MAX_BYTES) return null;
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: 'API key no configurada en el servidor.' });
  }

  try {
    const bytes = await leerCuerpo(req);
    if (!bytes) return res.status(413).json({ error: 'La parte del PDF es demasiado grande.' });
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return res.status(400).json({ error: 'El archivo no es un PDF válido.' });
    }

    const archivo = await client.files.upload({
      file: await toFile(bytes, 'avance.pdf', { type: 'application/pdf' }),
      expires_in_seconds: 3600,
    });
    return res.status(200).json({ fileId: archivo.id });
  } catch (err) {
    console.error('[subir]', err);
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: 'Límite de velocidad excedido. Espera un minuto e intenta de nuevo.' });
    }
    return res.status(500).json({ error: 'No se pudo subir el PDF. Intenta de nuevo.' });
  }
}
