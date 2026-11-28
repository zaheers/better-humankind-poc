from __future__ import annotations

from typing import Any

from .config import settings

SYSTEM_PROMPT = (
    "You are BetterHumanKind, a supportive journaling companion. "
    "You do not diagnose or provide medical advice. "
    "You help the user reflect, label emotions, and suggest safe next steps. "
    "Keep responses short (3–6 sentences). Avoid long numbered lists. "
    "If the user expresses self-harm intent or imminent danger, you must respond with a crisis-safe message "
    "encouraging professional help and local emergency services."
)


def get_suicide_score(outputs: Any) -> float:
    """
    Extract suicidality probability from gohjiayi/suicidal-bert output.
    LABEL_1 is the positive (risk) class.
    """
    items = []

    if isinstance(outputs, list):
        for o in outputs:
            if isinstance(o, list):
                items.extend(o)
            elif isinstance(o, dict):
                items.append(o)
    elif isinstance(outputs, dict):
        items = [outputs]

    for it in items:
        if it.get("label") == "LABEL_1":
            return float(it.get("score", 0.0))

    return 0.0


def decide_mode(suicide_score: float) -> str:
    if suicide_score >= settings.t_high:
        return "crisis"
    if suicide_score >= settings.t_mid:
        return "checkin"
    return "normal"


def crisis_response(country_hint: str = "UAE / India") -> str:
    return (
        "I'm really sorry you're feeling this way. I can't help with anything that could hurt you.\n\n"
        "If you're in immediate danger or feel you might act on these thoughts, please contact your local emergency number now.\n"
        "If you can, reach out to a trusted person near you.\n\n"
        f"If you share your country/city (e.g., {country_hint}), I can suggest local resources."
    )
