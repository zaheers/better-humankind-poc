# BetterHumanKind FastAPI Starter (POC)

A minimal FastAPI service wired to the notebook logic for **BetterHumanKind**:
- `POST /classify` — mental health signals + suicidality + emotion (English-first)
- `POST /chat` — safe routed response (crisis vs normal/check-in)
- `POST /translate` — optional NLLB translation (AR/HI ↔ EN)
- `GET /health` — health check

## Models (defaults)
Classification:
- `dsuram/distilbert-mentalhealth-classifier`
- `gohjiayi/suicidal-bert`
- `j-hartmann/emotion-english-distilroberta-base`

Dialogue:
- `TinyLlama/TinyLlama-1.1B-Chat-v1.0` (Transformers)

Translation (optional):
- `facebook/nllb-200-distilled-600M`

> Tip: Start English-only first. Enable translation after the service is stable.

---

## 1) Setup (local / WSL)

```bash
python -m venv .venv
source .venv/bin/activate
pip install -U pip
pip install -r requirements.txt
```

Run:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Open docs:
- http://localhost:8000/docs

---

## 2) Example requests

### Health
```bash
curl http://localhost:8000/health
```

### Classify
```bash
curl -s http://localhost:8000/classify \
  -H "Content-Type: application/json" \
  -d '{"text":"I feel overwhelmed and can’t sleep lately.","lang":"eng"}' | jq
```

### Chat (routes automatically)
```bash
curl -s http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"text":"I feel stressed at work and can’t switch off.","lang":"eng"}' | jq
```

### Translate (Arabic → English)
```bash
curl -s http://localhost:8000/translate \
  -H "Content-Type: application/json" \
  -d '{"text":"مرحبا كيف حالك؟","src_lang":"arb_Arab","tgt_lang":"eng_Latn"}' | jq
```

---

## 3) Environment variables

Copy `.env.example` to `.env` (optional).

Key options:
- `ENABLE_TRANSLATION=0|1`
- `T_HIGH=0.70` and `T_MID=0.40`
- `DEVICE=cpu` (default) or `cuda` if available

---

## 4) Notes / Guardrails

This is **non-clinical**. It does not diagnose or provide medical advice.
If risk is detected, it returns a crisis-safe response encouraging professional help and local emergency services.

---

## 5) Docker (optional)

```bash
docker build -t betterhumankind-api .
docker run --rm -p 8000:8000 betterhumankind-api
```
