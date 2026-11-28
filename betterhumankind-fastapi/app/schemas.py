from __future__ import annotations

from typing import Any, Dict, List, Optional, Literal
from pydantic import BaseModel


# ---------- Shared / nested models ----------

class ModelInfo(BaseModel):
    mh_model: str
    suicide_model: str
    emotion_model: str
    dialogue_model: str
    translation_model: Optional[str] = None
    device: str


class ScoreItem(BaseModel):
    label: str
    score: float


class Scores(BaseModel):
    mh: List[ScoreItem]
    emotion: List[ScoreItem]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


# ---------- Request models ----------

class ClassifyRequest(BaseModel):
    text: str
    lang: str = "eng"


class ChatRequest(BaseModel):
    # ✅ new (preferred)
    messages: Optional[List[ChatMessage]] = None

    # ✅ backward compatible
    text: Optional[str] = None

    lang: str = "eng"
    country_hint: str = "UAE / India"


class TranslateRequest(BaseModel):
    text: str
    src_lang: str
    tgt_lang: str


# ---------- Response models ----------

class HealthResponse(BaseModel):
    status: str = "ok"
    translation_enabled: bool = False
    device: str = "cpu"


class ClassifyResponse(BaseModel):
    input_lang: str
    text_en: str
    mode: str
    suicide_score: float

    # raw classifier outputs
    mh: List[Dict[str, Any]]
    emotion: List[Dict[str, Any]]

    # model metadata
    models: ModelInfo

    # readable summaries
    scores: Optional[Scores] = None

    # optional debug payload
    raw: Optional[Dict[str, Any]] = None


class ChatResponse(ClassifyResponse):
    response: str
    # echo back what was used
    messages_used: Optional[List[ChatMessage]] = None


class TranslateResponse(BaseModel):
    text: str
    src_lang: str
    tgt_lang: str
    translated_text: str
