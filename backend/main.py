from pathlib import Path
import joblib, numpy as np, pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = ROOT / "models" / "asl_model.pkl"
app = FastAPI(title="SignSense ASL API")
app.add_middleware(CORSMiddleware, allow_origins=["*"],
                   allow_methods=["*"], allow_headers=["*"])
artifact = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None

class PredictRequest(BaseModel):
    features: list[float] = Field(..., min_length=210, max_length=210)

@app.get("/api/health")
def health():
    return {"status": "ok", "model_loaded": artifact is not None}

@app.post("/api/predict")
def predict(body: PredictRequest):
    if artifact is None:
        raise HTTPException(503, "Train the model first: python train_model.py")
    x = np.asarray(body.features, dtype=np.float32)
    if not np.isfinite(x).all():
        raise HTTPException(400, "Features must be finite.")
    row = pd.DataFrame([x], columns=artifact["feature_columns"])
    model = artifact["model"]
    label = str(model.predict(row)[0])
    confidence = float(np.max(model.predict_proba(row)[0])) if hasattr(model, "predict_proba") else None
    return {"prediction": label, "confidence": confidence}

app.mount("/", StaticFiles(directory=ROOT / "web", html=True), name="web")
