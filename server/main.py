import io
from datetime import date
from pathlib import Path

import pdfplumber
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles

from ai_service import detectar

MAX_BYTES = 5 * 1024 * 1024
app = FastAPI(title="Que Toca Hoy")


def extraer_texto(contenido: bytes) -> str:
    with pdfplumber.open(io.BytesIO(contenido)) as pdf:
        return "\n".join(p.extract_text() or "" for p in pdf.pages)


def semana_de(fecha_iso: str, inicio_iso: str, semanas: int):
    try:
        f = date.fromisoformat(fecha_iso)
        i = date.fromisoformat(inicio_iso)
    except Exception:
        return None
    w = (f - i).days // 7 + 1
    return w if 1 <= w <= semanas else None


@app.post("/api/analizar")
async def analizar(curso: str = Form(...), semanas: int = Form(18),
                   inicio: str = Form(""), archivo: UploadFile = File(...)):
    if not 1 <= semanas <= 60:
        raise HTTPException(400, "El número de semanas debe estar entre 1 y 60")
    if not (archivo.filename or "").lower().endswith(".pdf"):
        raise HTTPException(400, "Sube un archivo PDF")
    contenido = await archivo.read()
    if len(contenido) > MAX_BYTES:
        raise HTTPException(413, "El PDF supera los 5 MB")
    try:
        texto = extraer_texto(contenido)
    except Exception:
        raise HTTPException(400, "No se pudo abrir el PDF")
    if not texto.strip():
        raise HTTPException(422, "El PDF no tiene texto legible (¿es una imagen escaneada?)")
    try:
        res = detectar(texto[:30000], curso, semanas, inicio)
    except Exception as e:
        raise HTTPException(502, f"Error al consultar la IA: {e}")

    eventos = []
    for e in res.events:
        w = e.w if (e.w and e.w <= semanas) else None
        if w is None and e.fecha:
            w = semana_de(e.fecha, inicio, semanas)
        eventos.append({"w": w, "t": e.t, "nombre": e.nombre, "fecha": e.fecha})
    return {"name": curso, "events": eventos}


@app.get("/api/salud")
def salud():
    return {"ok": True}


# Debe ir al final, después de las rutas /api
app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "static",
                           html=True), name="static")