from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from .models import get_classifiers, get_translation, get_dialogue
from .config import settings
from .safety import get_suicide_score, decide_mode, crisis_response, SYSTEM_PROMPT
from .utils.formatting import top_k_scores


# -------------------------
# Translation helpers
# -------------------------

def translate_to_en(text: str, lang: str) -> str:
    if not settings.enable_translation:
        return text  # assume EN

    if lang == "arb":
        src, tgt = "arb_Arab", "eng_Latn"
    elif lang == "hin":
        src, tgt = "hin_Deva", "eng_Latn"
    else:
        return text

    tok, model = get_translation()
    tok.src_lang = src
    x = tok(text, return_tensors="pt")
    y = model.generate(
        **x,
        forced_bos_token_id=tok.convert_tokens_to_ids(tgt),
        max_new_tokens=256,
    )
    return tok.batch_decode(y, skip_special_tokens=True)[0]


def translate_from_en(text_en: str, lang: str) -> str:
    if not settings.enable_translation:
        return text_en

    if lang == "arb":
        src, tgt = "eng_Latn", "arb_Arab"
    elif lang == "hin":
        src, tgt = "eng_Latn", "hin_Deva"
    else:
        return text_en

    tok, model = get_translation()
    tok.src_lang = src
    x = tok(text_en, return_tensors="pt")
    y = model.generate(
        **x,
        forced_bos_token_id=tok.convert_tokens_to_ids(tgt),
        max_new_tokens=256,
    )
    return tok.batch_decode(y, skip_special_tokens=True)[0]


# -------------------------
# Core classification
# -------------------------

def classify(text: str, lang: str = "eng") -> Dict[str, Any]:
    text_en = translate_to_en(text, lang)

    clf = get_classifiers()
    mh = clf["mh"]
    risk = clf["suicide"]
    emo = clf["emotion"]

    risk_out = risk(text_en)
    suicide_score = get_suicide_score(risk_out)
    mode = decide_mode(suicide_score)

    mh_out = mh(text_en)[0]
    emo_out = emo(text_en)[0]

    return {
        "input_lang": lang,
        "text_en": text_en,
        "mode": mode,
        "suicide_score": round(float(suicide_score), 3),

        "mh": mh_out,
        "emotion": emo_out,

        "scores": {
            "mh": top_k_scores(mh_out, k=3),
            "emotion": top_k_scores(emo_out, k=3),
        },

        "raw": {
            "risk": risk_out[0] if isinstance(risk_out, list) and len(risk_out) else risk_out,
        },
    }


def risk_emotion_check(text: str, lang: str = "eng") -> Dict[str, Any]:
    text_en = translate_to_en(text, lang)

    clf = get_classifiers()
    risk = clf["suicide"]
    emo = clf["emotion"]

    risk_out = risk(text_en)
    suicide_score = get_suicide_score(risk_out)
    mode = decide_mode(suicide_score)

    emo_out = emo(text_en)[0]

    return {
        "input_lang": lang,
        "text_en": text_en,
        "mode": mode,
        "suicide_score": round(float(suicide_score), 3),
        "mh": [],
        "emotion": emo_out,
        "scores": {
            "mh": [],
            "emotion": top_k_scores(emo_out, k=3),
        },
        "raw": {
            "risk": risk_out[0] if isinstance(risk_out, list) and len(risk_out) else risk_out,
        },
    }


# -------------------------
# Chat history prompt building
# -------------------------

def _coerce_messages(
    messages: Optional[List[Dict[str, str]]],
    text_fallback: Optional[str],
) -> List[Dict[str, str]]:
    if messages and len(messages) > 0:
        out: List[Dict[str, str]] = []
        for m in messages:
            role = (m.get("role") or "").strip()
            content = (m.get("content") or "").strip()
            if role not in ("user", "assistant") or not content:
                continue
            out.append({"role": role, "content": content})
        return out

    if text_fallback and text_fallback.strip():
        return [{"role": "user", "content": text_fallback.strip()}]

    return []


def _last_user_message(msgs: List[Dict[str, str]]) -> str:
    for m in reversed(msgs):
        if m["role"] == "user" and m["content"].strip():
            return m["content"].strip()
    return ""


def _trim_history(msgs: List[Dict[str, str]], max_turns: int) -> List[Dict[str, str]]:
    if max_turns <= 0:
        return msgs[-6:]
    return msgs[-(max_turns * 2 + 2):]


def _build_tinyllama_prompt(msgs: List[Dict[str, str]]) -> str:
    parts: List[str] = []
    parts.append(f"<|system|>\n{SYSTEM_PROMPT}\n")
    for m in msgs:
        if m["role"] == "user":
            parts.append(f"<|user|>\n{m['content'].strip()}\n")
        else:
            parts.append(f"<|assistant|>\n{m['content'].strip()}\n")
    parts.append("<|assistant|>\n")
    return "".join(parts)


# -------------------------
# Output cleanup (stop loops + remove stray tokens)
# -------------------------

_TOKEN_GARBAGE = [
    "<|system|>", "<|user|>", "<|assistant|>",
    "<user>", "</user>", "<assistant>", "</assistant>",
]


def _clean_model_text(text: str) -> str:
    t = text.strip()

    # Remove any accidental special tokens / tags
    for tok in _TOKEN_GARBAGE:
        t = t.replace(tok, "")

    # Normalize whitespace
    t = re.sub(r"\n{3,}", "\n\n", t).strip()

    # Stop runaway numbered lists (looping): keep first 5 items max
    lines = t.splitlines()
    numbered = [ln for ln in lines if re.match(r"^\s*\d+\.\s+", ln)]
    if len(numbered) >= 6:
        kept: List[str] = []
        count = 0
        for ln in lines:
            if re.match(r"^\s*\d+\.\s+", ln):
                count += 1
                if count > 5:
                    break
            kept.append(ln)
        t = "\n".join(kept).strip()

    # If we got truncated mid-numbered list, drop the last incomplete line
    lines2 = [ln.rstrip() for ln in t.splitlines()]
    if lines2:
        last = lines2[-1].strip()

        looks_incomplete_number = bool(re.match(r"^\d+\.\s*$", last))
        looks_incomplete_bullet = last in {"-", "•"} or last.endswith((":", "—"))
        looks_cut_mid_sentence = bool(last) and last[-1] not in ".?!”\"'"
        cut_like_be = bool(re.match(r"^\d+\.\s+\w{1,3}$", last))

        if looks_incomplete_number or looks_incomplete_bullet or cut_like_be or looks_cut_mid_sentence:
            if len(lines2) > 1:
                lines2 = lines2[:-1]
            t = "\n".join(lines2).strip()

    if not t:
        return "I hear you. What feels like the hardest part right now?"

    return t


# -------------------------
# Chat: history-aware
# -------------------------

def chat(
    *,
    messages: Optional[List[Dict[str, str]]] = None,
    text: Optional[str] = None,
    lang: str = "eng",
    country_hint: str = "UAE / India",
    max_turns: int = 6,
) -> Dict[str, Any]:
    msgs = _coerce_messages(messages, text)

    if not msgs:
        base = risk_emotion_check("", lang)
        base["response"] = translate_from_en("Tell me what you’d like to talk about.", lang)
        base["messages_used"] = []
        return base

    last_user = _last_user_message(msgs)
    if not last_user:
        base = risk_emotion_check("", lang)
        base["response"] = translate_from_en("Please send a message to continue.", lang)
        base["messages_used"] = msgs
        return base

    # Chat-time: risk + emotion on the LAST USER message
    c = risk_emotion_check(last_user, lang)

    # Crisis gate
    if c["mode"] == "crisis":
        resp_en = crisis_response(country_hint=country_hint)
        c["response"] = translate_from_en(resp_en, lang)
        c["messages_used"] = msgs
        return c

    trimmed = _trim_history(msgs, max_turns=max_turns)
    prompt = _build_tinyllama_prompt(trimmed)

    # Dialogue generation via pipeline (TinyLlama)
    gen = get_dialogue()

    # IMPORTANT:
    # - return_full_text=False => we only get the completion (prevents continuing the prompt / list)
    # - do_sample=True + repetition_penalty helps prevent loops
    out = gen(
        prompt,
        max_new_tokens=140,
        do_sample=True,
        temperature=0.7,
        top_p=0.9,
        repetition_penalty=1.15,
        return_full_text=False,
    )[0]["generated_text"]

    resp_en = _clean_model_text(out)

    c["response"] = translate_from_en(resp_en, lang)
    c["messages_used"] = trimmed
    return c
