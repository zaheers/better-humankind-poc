from typing import List, Dict, Any

def top_k_scores(
    items: List[Dict[str, Any]],
    k: int = 3,
    min_score: float = 0.01
) -> List[Dict[str, float]]:
    cleaned = [
        {"label": str(it.get("label", "")), "score": round(float(it.get("score", 0.0)), 3)}
        for it in items
        if float(it.get("score", 0.0)) >= min_score
    ]
    cleaned.sort(key=lambda x: x["score"], reverse=True)
    return cleaned[:k]
