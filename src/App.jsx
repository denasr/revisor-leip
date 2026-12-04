import { useState, useRef } from "react";
import {
  UploadCloud, FileText, CheckCircle, AlertTriangle, XCircle,
  Search, Download, Copy, RefreshCw, Loader2, ChevronDown, ChevronUp,
  BookOpen, Award, Lightbulb, BarChart3, FileCode, ClipboardPaste
} from "lucide-react";

import { CHECKLIST, SECCIONES, TOTAL } from "../lib/lista-cotejo.js";
import { dividirPdf } from "./dividirPdf.js";
import { revisarFormatoDocx } from "./formatoDocx.js";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsText(file, "utf-8");
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
  });

// Extrae texto plano de un .docx usando mammoth (cargado desde CDN en index.html)
const readDocx = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsArrayBuffer(file);
    reader.onload = async () => {
      try {
        const result = await window.mammoth.extractRawText({ arrayBuffer: reader.result });
        resolve(result.value);
      } catch (e) { reject(new Error("No se pudo leer el .docx. Asegúrate de que no esté protegido con contraseña.")); }
    };
    reader.onerror = reject;
  });

const STATUS_CFG = {
  Cumplido:        { color: "bg-emerald-100 text-emerald-800 border-emerald-300", icon: <CheckCircle className="w-4 h-4 text-emerald-600" /> },
  Parcial:         { color: "bg-amber-100 text-amber-800 border-amber-300",       icon: <AlertTriangle className="w-4 h-4 text-amber-500" /> },
  "No cumplido":   { color: "bg-red-100 text-red-800 border-red-300",             icon: <XCircle className="w-4 h-4 text-red-500" /> },
  "No encontrado": { color: "bg-slate-100 text-slate-600 border-slate-300",       icon: <Search className="w-4 h-4 text-slate-400" /> },
};

// ─────────────────────────────────────────────
// COMPONENTES
// ─────────────────────────────────────────────
function Badge({ estado }) {
  const cfg = STATUS_CFG[estado] ?? STATUS_CFG["No encontrado"];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${cfg.color}`}>
      {cfg.icon}{estado}
    </span>
  );
}

function RadialGauge({ pct, valoracion }) {
  const r = 54; const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 80 ? "#10b981" : pct >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div className="flex flex-col items-center">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#e2e8f0" strokeWidth="12" />
        <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="12"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 70 70)"
          style={{ transition: "stroke-dashoffset 1s ease" }} />
        <text x="70" y="66" textAnchor="middle" fontSize="28" fontWeight="800" fill={color}>{pct}%</text>
        <text x="70" y="86" textAnchor="middle" fontSize="11" fill="#64748b">cumplimiento</text>
      </svg>
      <span className={`mt-1 text-sm font-bold px-3 py-1 rounded-full border
        ${pct >= 80 ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
          pct >= 60 ? "bg-amber-50 text-amber-700 border-amber-200" :
          "bg-red-50 text-red-700 border-red-200"}`}>
        {valoracion}
      </span>
    </div>
  );
}

function MiniBar({ label, value, total, color }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-500">
        <span>{label}</span><span className="font-bold text-slate-700">{value}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SeccionAccordion({ seccion, criterios }) {
  const [open, setOpen] = useState(false);
  const cumplidos = criterios.filter(c => c.estado === "Cumplido").length;
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-4 border-0 cursor-pointer font-[inherit] bg-slate-50 hover:bg-slate-100 transition-colors text-left">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-700 text-sm">{seccion}</span>
          <span className="text-xs text-slate-400">{cumplidos}/{criterios.length} criterios cumplidos</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && (
        <div className="divide-y divide-slate-100">
          {criterios.map((c) => (
            <div key={c.id} className="p-4 grid grid-cols-[1fr_auto] gap-4 items-start">
              <div>
                <p className="text-sm text-slate-700 mb-1">{c.criterio}</p>
                <p className="text-xs text-slate-500 italic"
                  style={c.medido ? { fontStyle: "normal", color: "#1e3a5f" } : undefined}>{c.observacion}</p>
              </div>
              <Badge estado={c.estado} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// APP PRINCIPAL
// ─────────────────────────────────────────────
export default function App() {
  // Modo de entrada: "pdf" | "texto" | "archivo"
  const [modo, setModo] = useState("pdf");
  const [file, setFile] = useState(null);           // PDF o .md/.txt
  const [textoDirecto, setTextoDirecto] = useState(""); // textarea
  const [nombreTexto, setNombreTexto] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("resumen");
  const fileInputRef = useRef(null);
  const textoRef = useRef(null);

  const resetInput = () => { setFile(null); setTextoDirecto(""); setNombreTexto(""); setResults(null); setError(null); };

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };
  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.dataTransfer.files?.[0]) validateAndSetFile(e.dataTransfer.files[0]);
  };
  const handleFileSelect = (e) => { if (e.target.files?.[0]) validateAndSetFile(e.target.files[0]); };

  const validateAndSetFile = (f) => {
    setError(null);
    if (modo === "pdf") {
      if (f.type !== "application/pdf") { setError("Solo se aceptan archivos PDF."); return; }
      if (f.size > 20 * 1024 * 1024) { setError("El archivo supera los 20 MB."); return; }
    } else {
      const ext = f.name.split(".").pop().toLowerCase();
      if (!["md","txt","markdown","docx"].includes(ext)) { setError("Solo se aceptan archivos .docx, .md o .txt"); return; }
      if (f.size > 10 * 1024 * 1024) { setError("El archivo supera los 10 MB."); return; }
    }
    setFile(f); setResults(null);
  };

  // ── REPARADOR JSON ──
  const repairAndParse = (raw) => {
    let txt = raw.replace(/```json|```/g, "").trim();
    txt = txt.replace(/,\s*([\]}])/g, "$1");
    const stack = []; let inStr = false; let escape = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (!inStr) {
        if (ch === "{") stack.push("}");
        else if (ch === "[") stack.push("]");
        else if ((ch === "}" || ch === "]") && stack.length) stack.pop();
      }
    }
    if (inStr) txt += '"';
    txt = txt.replace(/,\s*$/, "");
    txt += stack.reverse().join("");
    return JSON.parse(txt);
  };

  // ── LLAMADAS AL SERVIDOR ──
  // El servidor arma la petición a Claude (modelo, instrucciones, límites);
  // aquí solo se manda el documento.
  const leerRespuesta = async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
    return data;
  };

  const llamarAnalizar = async (body) => {
    const response = await fetch("/api/analizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return (await leerRespuesta(response)).texto ?? "";
  };

  // Sube el PDF (dividido en partes si es grande) y devuelve sus fileIds.
  const subirPdf = async (archivo) => {
    setStatusMsg("Preparando PDF…");
    const partes = await dividirPdf(await archivo.arrayBuffer());
    const fileIds = [];
    for (const [i, parte] of partes.entries()) {
      setStatusMsg(partes.length > 1 ? `Subiendo PDF (parte ${i + 1} de ${partes.length})…` : "Subiendo PDF…");
      const response = await fetch("/api/subir", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: parte
      });
      fileIds.push((await leerRespuesta(response)).fileId);
    }
    return fileIds;
  };

  // ── DOCUMENTO A ANALIZAR según el modo ──
  const prepararFuente = async () => {
    if (modo === "pdf") {
      return { tipo: "pdf", fileIds: await subirPdf(file) };
    }

    // Texto: desde textarea o desde archivo .md/.txt/.docx
    if (modo === "texto") {
      return { tipo: "texto", nombre: nombreTexto.trim() || "Proyecto sin título", texto: textoDirecto.trim() };
    }
    const ext = file.name.split(".").pop().toLowerCase();
    const texto = ext === "docx" ? await readDocx(file) : await readFileAsText(file);
    return { tipo: "texto", nombre: file.name, texto };
  };

  // ── ANÁLISIS PRINCIPAL ──
  const handleAnalyze = async () => {
    const hayContenido = modo === "pdf" ? !!file
      : modo === "archivo" ? !!file
      : textoDirecto.trim().length > 100;

    if (!hayContenido) {
      setError(modo === "texto" ? "El texto es demasiado corto (mínimo 100 caracteres)." : "Selecciona un archivo primero.");
      return;
    }

    setLoading(true); setError(null); setResults(null);
    try {
      if (modo === "archivo") {
        const ext = file?.name.split(".").pop().toLowerCase();
        setStatusMsg(ext === "docx" ? "Extrayendo texto del Word…" : "Leyendo archivo…");
      }
      else if (modo === "texto") setStatusMsg("Preparando texto…");

      const fuente = await prepararFuente();

      // Word: el formato (fuente, interlineado, márgenes…) se mide en el archivo,
      // sin IA. Esos criterios reemplazan lo que estime Claude.
      let formato = [];
      if (modo === "archivo" && file.name.toLowerCase().endsWith(".docx")) {
        setStatusMsg("Midiendo el formato del Word…");
        try { formato = revisarFormatoDocx(await file.arrayBuffer()); }
        catch (e) { console.warn("No se pudo medir el formato del Word:", e); }
      }

      setStatusMsg(`Paso 1/2 · Evaluando ${TOTAL} criterios…`);
      const raw1 = await llamarAnalizar({ paso: "criterios", fuente });

      let parte1;
      try { parte1 = repairAndParse(raw1); }
      catch { throw new Error("No se pudo interpretar la respuesta. Intenta con un documento más corto."); }

      const criteriosMap = {};
      (parte1.criterios || []).forEach(c => { criteriosMap[c.id] = c; });
      const medidos = new Map(formato.map(r => [r.id, r]));
      const criteriosCompletos = CHECKLIST.map(item => {
        const base = criteriosMap[item.id] ?? {
          id: item.id, seccion: item.seccion, criterio: item.criterio,
          estado: "No encontrado", observacion: "No evaluado."
        };
        const m = medidos.get(item.id);
        return m ? { ...base, id: item.id, seccion: item.seccion, criterio: base.criterio ?? item.criterio,
                     estado: m.estado, observacion: m.observacion, medido: true } : base;
      });

      const cum = criteriosCompletos.filter(c => c.estado === "Cumplido").length;
      const par = criteriosCompletos.filter(c => c.estado === "Parcial").length;
      const noC = criteriosCompletos.filter(c => c.estado === "No cumplido").length;
      const noE = criteriosCompletos.filter(c => c.estado === "No encontrado").length;
      const pct = Math.round(((cum + par * 0.5) / TOTAL) * 100);
      const val = pct >= 80 ? "Excelente" : pct >= 60 ? "Suficiente" : "Requiere mejora";

      setStatusMsg("Paso 2/2 · Generando recomendaciones…");
      const problematicos = criteriosCompletos.filter(c => c.estado !== "Cumplido").slice(0, 20);
      const raw2 = await llamarAnalizar({
        paso: "recomendaciones",
        problematicos: problematicos.map(({ id, estado, observacion }) => ({ id, estado, observacion }))
      });

      let recomendaciones = [];
      try { recomendaciones = repairAndParse(raw2); } catch { recomendaciones = []; }
      if (!Array.isArray(recomendaciones)) recomendaciones = [];

      setResults({
        resumen: { ...parte1.resumen, cumplidos: cum, parciales: par, noCumplidos: noC, noEncontrados: noE, porcentaje: pct, valoracion: val },
        criterios: criteriosCompletos,
        medidos: formato.length,
        recomendaciones
      });
      setActiveTab("resumen");
    } catch (err) {
      console.error(err);
      setError("Error al analizar: " + err.message);
    } finally {
      setLoading(false); setStatusMsg("");
    }
  };

  const copyResumen = () => {
    if (!results) return;
    const label = modo === "texto" ? (nombreTexto || "Proyecto") : (file?.name ?? "Proyecto");
    const txt = `REVISIÓN LEIP — ${label}
══════════════════════════════════════
Valoración: ${results.resumen.valoracion} (${results.resumen.porcentaje}%)
Cumplidos: ${results.resumen.cumplidos} | Parciales: ${results.resumen.parciales} | No cumplidos: ${results.resumen.noCumplidos} | No encontrados: ${results.resumen.noEncontrados}

COMENTARIO GENERAL:
${results.resumen.comentarioGeneral}

RECOMENDACIONES PRIORITARIAS:
${results.recomendaciones.map((r, i) => `${i + 1}. ${r.aspecto}\n   ¿Por qué? ${r.importancia}\n   Acción: ${r.accion}`).join("\n\n")}`;
    navigator.clipboard.writeText(txt).then(() => alert("Resumen copiado ✓")).catch(() => {
      const ta = document.createElement("textarea"); ta.value = txt;
      document.body.appendChild(ta); ta.select(); document.execCommand("copy");
      document.body.removeChild(ta); alert("Copiado ✓");
    });
  };

  const criteriosPorSeccion = results
    ? SECCIONES.map(sec => ({ seccion: sec, criterios: results.criterios.filter(c => c.seccion === sec) })).filter(g => g.criterios.length > 0)
    : [];

  const hayContenido = modo === "pdf" ? !!file
    : modo === "archivo" ? !!file
    : textoDirecto.trim().length > 100;

  // ── RENDER ──
  return (
    <div style={{ fontFamily: "'Georgia','Times New Roman',serif", background: "#f8f6f0", minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap');
        *{box-sizing:border-box;}
        .serif-display{font-family:'Playfair Display',Georgia,serif;}
        .serif-body{font-family:'Source Serif 4',Georgia,serif;}
        @media print{.no-print{display:none!important;}body{background:white!important;}}
        .tab-active{border-bottom:3px solid #1e3a5f;color:#1e3a5f;font-weight:700;}
        .tab-inactive{color:#94a3b8;} .tab-inactive:hover{color:#475569;}
        .modo-active{background:#1e3a5f;color:white;border-color:#1e3a5f;}
        .modo-inactive{background:white;color:#475569;border-color:#e2e8f0;}
        .modo-inactive:hover{border-color:#1e3a5f;color:#1e3a5f;}
        .upload-zone:hover{border-color:#1e3a5f;background:#f0f4f8;}
        .btn-primary{background:#1e3a5f;color:white;}
        .btn-primary:hover:not(:disabled){background:#152d4a;}
        .btn-primary:disabled{background:#94a3b8;cursor:not-allowed;}
        textarea:focus{outline:2px solid #1e3a5f;outline-offset:2px;}
        @keyframes spin{to{transform:rotate(360deg);}}
      `}</style>

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "2rem 1rem" }}>

        {/* CABECERA */}
        <header style={{ textAlign: "center", marginBottom: "2rem", paddingBottom: "1.5rem", borderBottom: "2px solid #1e3a5f" }}>
          <p style={{ fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", color: "#64748b", marginBottom: 6 }} className="serif-body">
            Universidad Pedagógica Nacional · Unidad 321 Zacatecas
          </p>
          <h1 style={{ fontSize: "clamp(1.8rem,5vw,2.8rem)", fontWeight: 900, color: "#1e3a5f", lineHeight: 1.1, margin: "0 0 8px" }} className="serif-display">
            Revisor Académico LEIP
          </h1>
          <p style={{ color: "#64748b", fontSize: 14, fontStyle: "italic" }} className="serif-body">
            Sistema de retroalimentación automática · {TOTAL} criterios evaluados
          </p>
        </header>

        {/* ZONA DE ENTRADA */}
        {!results && (
          <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: "2rem", marginBottom: "1.5rem", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }} className="no-print">

            {/* SELECTOR DE MODO */}
            <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#64748b", marginBottom: 10 }} className="serif-body">
              ¿Cómo quieres enviar tu proyecto?
            </p>
            <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap" }}>
              {[
                { id: "pdf",     label: "Subir PDF",          icon: <FileText style={{ width: 16, height: 16 }} />,         desc: "Archivo .pdf · máx. 20 MB" },
                { id: "archivo", label: "Subir Word/MD/TXT",  icon: <FileCode style={{ width: 16, height: 16 }} />,         desc: "Archivo .docx, .md o .txt · más rápido" },
                { id: "texto",   label: "Pegar texto",        icon: <ClipboardPaste style={{ width: 16, height: 16 }} />,   desc: "Copia y pega directamente" },
              ].map(m => (
                <button key={m.id} onClick={() => { setModo(m.id); resetInput(); }}
                  className={modo === m.id ? "modo-active" : "modo-inactive"}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 8, border: "2px solid", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.2s", flex: 1, minWidth: 160 }}>
                  {m.icon}
                  <div style={{ textAlign: "left" }}>
                    <div>{m.label}</div>
                    <div style={{ fontSize: 10, fontWeight: 400, opacity: 0.75 }}>{m.desc}</div>
                  </div>
                </button>
              ))}
            </div>

            {/* ZONA PDF */}
            {modo === "pdf" && (
              <div className="upload-zone" onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver} onDrop={handleDrop}
                style={{ border: `2px dashed ${file ? "#10b981" : "#cbd5e1"}`, borderRadius: 10, padding: "2.5rem 2rem", textAlign: "center", cursor: "pointer", transition: "all 0.2s", background: file ? "#f0fdf4" : "transparent" }}>
                <input type="file" accept=".pdf" ref={fileInputRef} onChange={handleFileSelect} style={{ display: "none" }} />
                {file ? (
                  <>
                    <FileText style={{ width: 44, height: 44, color: "#10b981", margin: "0 auto 12px" }} />
                    <p style={{ fontWeight: 700, color: "#065f46", marginBottom: 4 }} className="serif-body">{file.name}</p>
                    <p style={{ fontSize: 13, color: "#6ee7b7" }}>{(file.size / 1048576).toFixed(2)} MB · listo para analizar</p>
                  </>
                ) : (
                  <>
                    <UploadCloud style={{ width: 44, height: 44, color: "#94a3b8", margin: "0 auto 12px" }} />
                    <p style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }} className="serif-body">Arrastra tu PDF aquí</p>
                    <p style={{ fontSize: 13, color: "#94a3b8" }}>o haz clic para seleccionar · máx. 20 MB</p>
                  </>
                )}
              </div>
            )}

            {/* ZONA ARCHIVO DOCX/MD/TXT */}
            {modo === "archivo" && (
              <div className="upload-zone" onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver} onDrop={handleDrop}
                style={{ border: `2px dashed ${file ? "#10b981" : "#6366f1"}`, borderRadius: 10, padding: "2.5rem 2rem", textAlign: "center", cursor: "pointer", transition: "all 0.2s", background: file ? "#f0fdf4" : "#fafafa" }}>
                <input type="file" accept=".docx,.md,.txt,.markdown" ref={fileInputRef} onChange={handleFileSelect} style={{ display: "none" }} />
                {file ? (
                  <>
                    <FileCode style={{ width: 44, height: 44, color: "#10b981", margin: "0 auto 12px" }} />
                    <p style={{ fontWeight: 700, color: "#065f46", marginBottom: 4 }} className="serif-body">{file.name}</p>
                    <p style={{ fontSize: 13, color: "#6ee7b7" }}>{(file.size / 1024).toFixed(1)} KB · listo para analizar</p>
                  </>
                ) : (
                  <>
                    <FileCode style={{ width: 44, height: 44, color: "#6366f1", margin: "0 auto 12px" }} />
                    <p style={{ fontWeight: 600, color: "#475569", marginBottom: 4 }} className="serif-body">Arrastra tu archivo aquí</p>
                    <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 16 }}>Formatos aceptados: <strong>.docx · .md · .txt</strong> · máx. 10 MB</p>
                    <div style={{ display: "inline-grid", gridTemplateColumns: "1fr 1fr", gap: 8, textAlign: "left" }}>
                      <div style={{ padding: "8px 12px", background: "#ede9fe", borderRadius: 8 }}>
                        <p style={{ fontSize: 11, color: "#5b21b6", margin: 0, fontWeight: 700 }}>📄 Word (.docx)</p>
                        <p style={{ fontSize: 11, color: "#7c3aed", margin: "2px 0 0" }}>Guarda directamente como .docx</p>
                      </div>
                      <div style={{ padding: "8px 12px", background: "#ede9fe", borderRadius: 8 }}>
                        <p style={{ fontSize: 11, color: "#5b21b6", margin: 0, fontWeight: 700 }}>📝 Texto (.txt)</p>
                        <p style={{ fontSize: 11, color: "#7c3aed", margin: "2px 0 0" }}>Word: Guardar como → Texto sin formato</p>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ZONA TEXTO DIRECTO */}
            {modo === "texto" && (
              <div>
                <input
                  type="text"
                  placeholder="Nombre del proyecto (opcional)"
                  value={nombreTexto}
                  onChange={e => setNombreTexto(e.target.value)}
                  style={{ width: "100%", padding: "10px 14px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 14, marginBottom: 10, fontFamily: "Georgia, serif" }}
                />
                <textarea
                  ref={textoRef}
                  value={textoDirecto}
                  onChange={e => setTextoDirecto(e.target.value)}
                  placeholder="Pega aquí el texto completo de tu proyecto LEIP...&#10;&#10;Puedes copiar desde Word, Google Docs o cualquier editor de texto."
                  style={{ width: "100%", height: 280, padding: "14px", border: "2px solid #e2e8f0", borderRadius: 10, fontSize: 13, lineHeight: 1.6, resize: "vertical", fontFamily: "Georgia, serif" }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                  <p style={{ fontSize: 12, color: textoDirecto.length < 100 ? "#ef4444" : "#10b981" }}>
                    {textoDirecto.length} caracteres {textoDirecto.length < 100 ? "(mínimo 100)" : "✓"}
                  </p>
                  <p style={{ fontSize: 12, color: "#94a3b8" }}>
                    ~{Math.round(textoDirecto.split(/\s+/).length / 250)} páginas estimadas
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div style={{ marginTop: 16, padding: "12px 16px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, color: "#dc2626", fontSize: 14 }}>
                {error}
              </div>
            )}

            <div style={{ textAlign: "center", marginTop: 24 }}>
              <button onClick={handleAnalyze} disabled={!hayContenido || loading} className="btn-primary"
                style={{ padding: "12px 36px", borderRadius: 8, border: "none", fontSize: 15, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 10, cursor: "pointer", transition: "background 0.2s" }}>
                {loading
                  ? <><Loader2 style={{ width: 20, height: 20, animation: "spin 1s linear infinite" }} />{statusMsg}</>
                  : <><Search style={{ width: 20, height: 20 }} />Iniciar Revisión Automática</>}
              </button>
            </div>

            {/* INFO */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginTop: 24 }}>
              {[
                { icon: <BookOpen style={{ width: 20, height: 20, color: "#1e3a5f" }} />, txt: "52 criterios de la Lista de Cotejo oficial LEIP" },
                { icon: <BarChart3 style={{ width: 20, height: 20, color: "#1e3a5f" }} />, txt: "Reporte por sección con porcentaje de cumplimiento" },
                { icon: <Lightbulb style={{ width: 20, height: 20, color: "#1e3a5f" }} />, txt: "Recomendaciones formativas y accionables" },
              ].map((d, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 14px", background: "#f8f6f0", borderRadius: 8, border: "1px solid #e9e5db" }}>
                  {d.icon}
                  <p style={{ fontSize: 12, color: "#64748b", lineHeight: 1.4 }} className="serif-body">{d.txt}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RESULTADOS */}
        {results && (
          <div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginBottom: 16 }} className="no-print">
              <button onClick={() => { setResults(null); }}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", border: "1px solid #e2e8f0", borderRadius: 8, background: "white", color: "#475569", fontSize: 13, cursor: "pointer" }}>
                <RefreshCw style={{ width: 15, height: 15 }} />Nuevo análisis
              </button>
              <button onClick={copyResumen}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", border: "1px solid #bfdbfe", borderRadius: 8, background: "#eff6ff", color: "#1d4ed8", fontSize: 13, cursor: "pointer" }}>
                <Copy style={{ width: 15, height: 15 }} />Copiar resumen
              </button>
              <button onClick={() => window.print()}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, background: "#1e3a5f", color: "white", fontSize: 13, border: "none", cursor: "pointer" }}>
                <Download style={{ width: 15, height: 15 }} />Imprimir / PDF
              </button>
            </div>

            <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
              <div style={{ display: "flex", borderBottom: "1px solid #e2e8f0", background: "#f8fafc" }} className="no-print">
                {[
                  { id: "resumen", label: "Resumen", icon: <Award style={{ width: 15, height: 15 }} /> },
                  { id: "criterios", label: "Por criterio", icon: <BookOpen style={{ width: 15, height: 15 }} /> },
                  { id: "recomendaciones", label: "Recomendaciones", icon: <Lightbulb style={{ width: 15, height: 15 }} /> },
                ].map(tab => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                    className={activeTab === tab.id ? "tab-active" : "tab-inactive"}
                    style={{ flex: 1, padding: "14px 8px", border: "none", background: "transparent", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                    {tab.icon}{tab.label}
                  </button>
                ))}
              </div>

              <div style={{ padding: "2rem" }}>
                {activeTab === "resumen" && (
                  <div>
                    <h2 style={{ fontWeight: 900, fontSize: "1.4rem", color: "#1e3a5f", marginBottom: "1.5rem" }} className="serif-display">Resumen Ejecutivo</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 24, alignItems: "start", marginBottom: 24 }}>
                      <RadialGauge pct={results.resumen.porcentaje} valoracion={results.resumen.valoracion} />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <MiniBar label="Cumplidos"      value={results.resumen.cumplidos}      total={TOTAL} color="bg-emerald-500" />
                        <MiniBar label="Parciales"      value={results.resumen.parciales}      total={TOTAL} color="bg-amber-400" />
                        <MiniBar label="No cumplidos"   value={results.resumen.noCumplidos}    total={TOTAL} color="bg-red-500" />
                        <MiniBar label="No encontrados" value={results.resumen.noEncontrados}  total={TOTAL} color="bg-slate-300" />
                        <div style={{ gridColumn: "1/-1", paddingTop: 6 }}>
                          <p style={{ fontSize: 12, color: "#94a3b8", fontStyle: "italic" }}>Total de criterios evaluados: {TOTAL}</p>
                          {results.medidos > 0 && (
                            <p style={{ fontSize: 12, color: "#1e3a5f", marginTop: 4 }}>
                              {results.medidos} criterios de formato se midieron directamente en tu Word, sin IA. Aparecen en la pestaña "Por criterio" como "Medido en el Word".
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div style={{ background: "#f0f4f8", borderLeft: "4px solid #1e3a5f", padding: "16px 20px", borderRadius: "0 8px 8px 0" }}>
                      <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#1e3a5f", marginBottom: 6 }}>Comentario del revisor</p>
                      <p style={{ color: "#334155", lineHeight: 1.7, fontSize: 14 }} className="serif-body">{results.resumen.comentarioGeneral}</p>
                    </div>
                    <h3 style={{ fontWeight: 700, fontSize: "1rem", color: "#1e3a5f", margin: "24px 0 12px" }} className="serif-display">Estado por sección</h3>
                    <div style={{ display: "grid", gap: 8 }}>
                      {criteriosPorSeccion.map(({ seccion, criterios }) => {
                        const cum = criterios.filter(c => c.estado === "Cumplido").length;
                        const par = criterios.filter(c => c.estado === "Parcial").length;
                        const pct = Math.round(((cum + par * 0.5) / criterios.length) * 100);
                        const color = pct >= 80 ? "#10b981" : pct >= 60 ? "#f59e0b" : "#ef4444";
                        return (
                          <div key={seccion} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0", borderBottom: "1px solid #f1f5f9" }}>
                            <span style={{ fontSize: 12, color: "#64748b", width: 240, flexShrink: 0 }}>{seccion}</span>
                            <div style={{ flex: 1, height: 6, background: "#e2e8f0", borderRadius: 3 }}>
                              <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 3, transition: "width 0.7s ease" }} />
                            </div>
                            <span style={{ fontSize: 12, fontWeight: 700, color, width: 38, textAlign: "right" }}>{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeTab === "criterios" && (
                  <div>
                    <h2 style={{ fontWeight: 900, fontSize: "1.4rem", color: "#1e3a5f", marginBottom: "1.5rem" }} className="serif-display">Evaluación por Criterio</h2>
                    <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }} className="no-print">
                      {Object.entries(STATUS_CFG).map(([estado, cfg]) => {
                        const count = results.criterios.filter(c => c.estado === estado).length;
                        return (
                          <span key={estado} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${cfg.color}`}>
                            {cfg.icon}{estado}: {count}
                          </span>
                        );
                      })}
                    </div>
                    <div style={{ display: "grid", gap: 10 }}>
                      {criteriosPorSeccion.map(({ seccion, criterios }) => (
                        <SeccionAccordion key={seccion} seccion={seccion} criterios={criterios} />
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === "recomendaciones" && (
                  <div>
                    <h2 style={{ fontWeight: 900, fontSize: "1.4rem", color: "#1e3a5f", marginBottom: "1.5rem" }} className="serif-display">Recomendaciones Prioritarias</h2>
                    {results.recomendaciones.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "3rem", background: "#f0fdf4", borderRadius: 12, border: "1px solid #a7f3d0" }}>
                        <CheckCircle style={{ width: 48, height: 48, color: "#10b981", margin: "0 auto 12px" }} />
                        <p style={{ fontWeight: 700, fontSize: "1.1rem", color: "#065f46" }}>¡Excelente trabajo!</p>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 16 }}>
                        {results.recomendaciones.map((rec, i) => (
                          <div key={i} style={{ borderLeftWidth: 4, borderLeftStyle: "solid", borderLeftColor: "#f59e0b", padding: "16px 20px", background: "white", borderRadius: "0 10px 10px 0", border: "1px solid #e2e8f0" }}>
                            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                              <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#fef3c7", color: "#92400e", fontSize: 13, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</span>
                              <div style={{ flex: 1 }}>
                                <h3 style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 15, marginBottom: 8 }} className="serif-display">{rec.aspecto}</h3>
                                <p style={{ fontSize: 13, color: "#64748b", marginBottom: 8, lineHeight: 1.5 }} className="serif-body">
                                  <strong style={{ color: "#475569" }}>¿Por qué importa?</strong> {rec.importancia}
                                </p>
                                <div style={{ background: "#f8f6f0", padding: "10px 14px", borderRadius: 8, fontSize: 13, color: "#334155" }} className="serif-body">
                                  <strong style={{ color: "#1e3a5f" }}>Acción sugerida: </strong>{rec.accion}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <footer style={{ textAlign: "center", marginTop: 32, paddingTop: 16, borderTop: "1px solid #e2e8f0" }}>
          <p style={{ fontSize: 11, color: "#94a3b8", letterSpacing: "0.05em" }} className="serif-body">
            Revisor LEIP · UPN Unidad 321 Zacatecas · {TOTAL} criterios según Lista de Cotejo oficial · Diseño y Desarrollo Web Rafael Dena
          </p>
        </footer>
      </div>
    </div>
  );
}
