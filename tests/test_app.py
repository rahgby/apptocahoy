import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import main
from schema import Evento, Resultado

client = TestClient(main.app)


def test_evento_valido():
    assert Evento(w=5, t="PRACTICA CALIFICADA").w == 5


def test_tipo_se_normaliza():
    assert Evento(w=5, t="práctica calificada").t == "PRACTICA CALIFICADA"


def test_tipo_libre_permitido():
    assert Evento(w=3, t="Laboratorio").t == "LABORATORIO"


def test_semana_fuera_de_rango():
    with pytest.raises(ValidationError):
        Evento(w=99, t="EXAMEN FINAL")


def test_semana_desde_fecha():
    assert main.semana_de("2026-08-24", "2026-08-10", 18) == 3


def test_fecha_fuera_del_ciclo():
    assert main.semana_de("2027-08-24", "2026-08-10", 18) is None


def test_analizar_con_ia_simulada(monkeypatch):
    monkeypatch.setattr(main, "extraer_texto", lambda b: "Semana 5: PC1")
    monkeypatch.setattr(main, "detectar", lambda *a, **k: Resultado(
        events=[Evento(w=5, t="PRACTICA CALIFICADA", nombre="PC1")]))
    r = client.post("/api/analizar",
                    data={"curso": "X", "semanas": "18", "inicio": "2026-08-10"},
                    files={"archivo": ("a.pdf", b"%PDF", "application/pdf")})
    assert r.status_code == 200
    assert r.json()["events"][0]["w"] == 5


def test_rechaza_archivo_no_pdf():
    r = client.post("/api/analizar", data={"curso": "X"},
                    files={"archivo": ("a.txt", b"hola", "text/plain")})
    assert r.status_code == 400