import os
import time

from dotenv import load_dotenv
from pydantic import ValidationError

from prompts import SISTEMA
from schema import Resultado

load_dotenv()

TRANSITORIOS = ("503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED",
                "500", "INTERNAL", "overloaded", "timeout")


def _gemini(modelo: str, sistema: str, usuario: str) -> str:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
    r = client.models.generate_content(
        model=modelo,
        contents=usuario,
        config=types.GenerateContentConfig(
            system_instruction=sistema,
            response_mime_type="application/json",
            temperature=0,
        ),
    )
    return r.text


def _openai(modelo: str, sistema: str, usuario: str) -> str:
    from openai import OpenAI

    client = OpenAI()  # lee OPENAI_API_KEY del entorno
    args = dict(
        model=modelo,
        response_format={"type": "json_object"},
        messages=[{"role": "system", "content": sistema},
                  {"role": "user", "content": usuario}],
    )
    try:
        r = client.chat.completions.create(temperature=0, **args)
    except Exception as e:
        if "temperature" in str(e).lower():
            r = client.chat.completions.create(**args)  # el modelo no la admite
        else:
            raise
    return r.choices[0].message.content


def _modelos() -> list:
    principal = os.getenv("MODELO_IA", "gemini-3.7-flash")
    respaldo = [m.strip() for m in os.getenv("MODELO_RESPALDO", "").split(",") if m.strip()]
    return [principal] + respaldo


def llamar(sistema: str, usuario: str, intentos: int = 3) -> str:
    funcion = _openai if os.getenv("PROVEEDOR", "gemini") == "openai" else _gemini
    ultimo_error = None
    for modelo in _modelos():
        for i in range(intentos):
            try:
                return funcion(modelo, sistema, usuario)
            except Exception as e:
                ultimo_error = e
                if not any(c in str(e) for c in TRANSITORIOS):
                    raise  # error real (clave inválida, modelo inexistente...)
                time.sleep(2 ** i)  # espera 1, 2 y 4 segundos
    raise ultimo_error


def detectar(texto: str, curso: str, semanas: int = 18, inicio: str = "") -> Resultado:
    contexto = f"Curso: {curso}\nEl ciclo tiene {semanas} semanas."
    if inicio:
        contexto += f" La semana 1 empieza el {inicio}."
    usuario = f"{contexto}\n\nDOCUMENTO:\n{texto}"
    for _ in range(2):
        salida = llamar(SISTEMA, usuario)
        try:
            return Resultado.model_validate_json(salida)
        except ValidationError as e:
            usuario += (f"\n\nTu respuesta anterior fue inválida: {e}\n"
                        "Corrígela y responde solo con JSON válido.")
    raise ValueError("La IA no devolvió un JSON válido tras 2 intentos")