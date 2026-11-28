from __future__ import annotations

from functools import lru_cache
from typing import Any, Dict, Tuple

import torch
from transformers import pipeline, AutoTokenizer, AutoModelForSeq2SeqLM

from .config import settings


def _hf_device() -> int:
    """
    HuggingFace pipeline device:
      -1 => CPU
       0 => first CUDA GPU
    """
    if settings.device == "cuda" and torch.cuda.is_available():
        return 0
    return -1


@lru_cache(maxsize=1)
def get_classifiers() -> Dict[str, Any]:
    """
    Returns HF pipelines for mh / suicide / emotion.
    """
    device = _hf_device()

    mh = pipeline(
        "text-classification",
        model=settings.mh_model,
        top_k=None,
        device=device,
    )

    suicide = pipeline(
        "text-classification",
        model=settings.suicide_model,
        top_k=None,
        device=device,
    )

    emotion = pipeline(
        "text-classification",
        model=settings.emotion_model,
        top_k=None,
        device=device,
    )

    return {"mh": mh, "suicide": suicide, "emotion": emotion}


@lru_cache(maxsize=1)
def get_translation() -> Tuple[Any, Any]:
    """
    Loads NLLB tokenizer + model (used by /translate).
    """
    if not settings.enable_translation:
        raise RuntimeError("Translation is disabled (ENABLE_TRANSLATION=0).")

    tok = AutoTokenizer.from_pretrained(settings.nllb_model)
    model = AutoModelForSeq2SeqLM.from_pretrained(settings.nllb_model)

    if settings.device == "cuda" and torch.cuda.is_available():
        model = model.to("cuda")

    model.eval()
    return tok, model


@lru_cache(maxsize=1)
def get_dialogue() -> Any:
    """
    Dialogue pipeline used by /chat.
    For TinyLlama, pipeline("text-generation") is the simplest stable approach.
    """
    device = _hf_device()

    gen = pipeline(
        "text-generation",
        model=settings.dialogue_model,
        device=device,
    )
    return gen
