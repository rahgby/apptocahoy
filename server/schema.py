import unicodedata
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


class Evento(BaseModel):
    w: Optional[int] = Field(default=None, ge=1, le=60)
    t: str
    nombre: str = ""
    fecha: Optional[str] = None

    @field_validator("t")
    @classmethod
    def normalizar(cls, v: str) -> str:
        v = unicodedata.normalize("NFD", v.strip())
        v = "".join(c for c in v if unicodedata.category(c) != "Mn")
        return v.upper() or "OTRO"


class Resultado(BaseModel):
    events: List[Evento]