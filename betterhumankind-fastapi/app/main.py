from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .schemas import (
    ClassifyRequest,
    ClassifyResponse,
    ChatRequest,
    ChatResponse,
    TranslateRequest,
    TranslateResponse,
    ModelInfo,
)
from .service import classify as classify_fn, chat as chat_fn
from .models import get_translation


def model_info() -> ModelInfo:
    return ModelInfo(
        mh_model=settings.mh_model,
        suicide_model=settings.suicide_model,
        emotion_model=settings.emotion_model,
        dialogue_model=settings.dialogue_model,
        translation_model=settings.nllb_model if settings.enable_translation else None,
        device=settings.device,
    )


app = FastAPI(title="BetterHumanKind POC API", version="0.1.0")

# DEV CORS (tighten for prod)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5000",
        "http://127.0.0.1:5000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],  # includes OPTIONS
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "translation_enabled": settings.enable_translation,
        "device": settings.device,
        "models": model_info(),
    }


@app.post("/classify", response_model=ClassifyResponse)
def classify(req: ClassifyRequest):
    try:
        out = classify_fn(req.text, req.lang)
        out["models"] = model_info()
        return out
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    try:
        msgs = None
        if req.messages:
            msgs = [m.model_dump() for m in req.messages]

        out = chat_fn(
            messages=msgs,
            text=req.text,
            lang=req.lang,
            country_hint=req.country_hint,
        )
        out["models"] = model_info()
        return out
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/translate", response_model=TranslateResponse)
def translate(req: TranslateRequest):
    if not settings.enable_translation:
        raise HTTPException(
            status_code=400,
            detail="Translation is disabled. Set ENABLE_TRANSLATION=1 in .env",
        )

    try:
        tok, model = get_translation()
        tok.src_lang = req.src_lang

        x = tok(req.text, return_tensors="pt")
        y = model.generate(
            **x,
            forced_bos_token_id=tok.convert_tokens_to_ids(req.tgt_lang),
            max_new_tokens=256,
        )
        text_out = tok.batch_decode(y, skip_special_tokens=True)[0]

        return {
            "text": req.text,
            "src_lang": req.src_lang,
            "tgt_lang": req.tgt_lang,
            "translated_text": text_out,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
