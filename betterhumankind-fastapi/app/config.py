from pydantic import BaseModel
from dotenv import load_dotenv
import os

load_dotenv()

class Settings(BaseModel):
    enable_translation: bool = os.getenv("ENABLE_TRANSLATION", "0") == "1"
    t_high: float = float(os.getenv("T_HIGH", "0.70"))
    t_mid: float = float(os.getenv("T_MID", "0.40"))
    device: str = os.getenv("DEVICE", "cpu")

    mh_model: str = os.getenv("MH_MODEL", "dsuram/distilbert-mentalhealth-classifier")
    suicide_model: str = os.getenv("SUICIDE_MODEL", "gohjiayi/suicidal-bert")
    emotion_model: str = os.getenv("EMOTION_MODEL", "j-hartmann/emotion-english-distilroberta-base")
    dialogue_model: str = os.getenv("DIALOGUE_MODEL", "TinyLlama/TinyLlama-1.1B-Chat-v1.0")
    nllb_model: str = os.getenv("NLLB_MODEL", "facebook/nllb-200-distilled-600M")

settings = Settings()
