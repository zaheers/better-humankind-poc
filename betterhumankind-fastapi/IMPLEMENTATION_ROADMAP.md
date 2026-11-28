# BetterHumanKind: Implementation Roadmap (v1.0)

This document is the master plan for evolving the BetterHumanKind POC into a full-scale mental health platform.

## Phase 1: The Empathy Engine (Core AI)
- **Model Upgrade**: Replace TinyLlama with **Google Gemma 2 (2B/9B)**.
- **Improved Context**: Expand character window and history tracking.
- **Universal Translation**: Generalize the NLLB language engine to support all 200+ languages.

## Phase 2: Multi-Modal Expansion
- **Audio (Voice-to-Voice)**: Integrate **Whisper** for STT and **MeloTTS** for high-quality voice synthesis.
- **Vision (Contextual Images)**: Use **PaliGemma** to allow users to provide visual journal entries.

## Phase 3: Productization & Safety
- **Database**: Implement PostgreSQL and Redis for session memory.
- **Safety Shield**: Maintain existing specialist models (BERT/RoBERTa) as primary risk guardrails.

*Detailed technical tasks are available in the repository documentation.*
