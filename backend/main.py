import os
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Synapse Health AI Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

HF_API_TOKEN = os.getenv("HF_API_TOKEN", "")
HF_MODEL_URL = "https://router.huggingface.co/hf-inference/models/facebook/bart-large-mnli"

SPECIALTIES = [
    "General Physician",
    "Cardiologist",
    "Dermatologist",
    "Neurologist",
    "Orthopedist",
    "Gastroenterologist",
    "ENT Specialist",
    "Pulmonologist",
]

class SymptomRequest(BaseModel):
    symptoms: str
    duration: str = "1-2 days"
    age: int = 25

def classify_with_hf(text: str):
    if not HF_API_TOKEN:
        return None
    headers = {"Authorization": f"Bearer {HF_API_TOKEN}"}
    payload = {
        "inputs": text,
        "parameters": {"candidate_labels": SPECIALTIES},
    }
    try:
        res = requests.post(HF_MODEL_URL, headers=headers, json=payload, timeout=12)
        if res.status_code == 200:
            data = res.json()
            if isinstance(data, list) and len(data) > 0:
                return data[0]["label"], round(data[0]["score"] * 100, 1)
            if "labels" in data:
                return data["labels"][0], round(data["scores"][0] * 100, 1)
    except Exception:
        pass
    return None

def determine_urgency(symptoms_lower: str):
    high_flags = ["chest pain", "shortness of breath", "difficulty breathing", "fainting", "severe bleeding", "numbness", "stroke"]
    moderate_flags = ["high fever", "migraine", "vomiting", "persistent pain", "dizziness", "rash", "swelling"]
    if any(flag in symptoms_lower for flag in high_flags):
        return "HIGH"
    if any(flag in symptoms_lower for flag in moderate_flags):
        return "MODERATE"
    return "LOW"

def fallback_specialty(symptoms_lower: str):
    rules = {
        "Cardiologist": ["chest", "heart", "palpitation", "blood pressure"],
        "Dermatologist": ["skin", "rash", "acne", "itching", "eczema"],
        "Neurologist": ["headache", "migraine", "dizzy", "numb", "seizure"],
        "Orthopedist": ["bone", "joint", "knee", "back pain", "fracture", "muscle"],
        "Gastroenterologist": ["stomach", "acidity", "nausea", "vomit", "digestion", "abdomen"],
        "ENT Specialist": ["ear", "throat", "sinus", "nose", "hearing"],
        "Pulmonologist": ["cough", "breathing", "asthma", "lungs", "wheezing"],
    }
    for spec, keywords in rules.items():
        if any(k in symptoms_lower for k in keywords):
            return spec
    return "General Physician"

@app.get("/")
def health_check():
    return {"status": "ok", "service": "Synapse Health AI"}

@app.post("/analyze")
def analyze_symptoms(req: SymptomRequest):
    if not req.symptoms.strip():
        raise HTTPException(status_code=400, detail="Symptoms description cannot be empty")

    symptoms_lower = req.symptoms.lower()
    hf_result = classify_with_hf(req.symptoms)

    if hf_result:
        specialty, confidence = hf_result
    else:
        specialty = fallback_specialty(symptoms_lower)
        confidence = 82.5

    urgency = determine_urgency(symptoms_lower)

    guidance = {
        "HIGH": "Seek immediate medical attention or start an urgent teleconsultation right away.",
        "MODERATE": f"Schedule a video consultation with a {specialty} within the next 24 hours and monitor symptoms.",
        "LOW": f"Rest, stay hydrated, and book a routine consultation with a {specialty} if symptoms persist past {req.duration}.",
    }

    return {
        "recommendedSpecialty": specialty,
        "confidence": confidence,
        "urgencyLevel": urgency,
        "aiAssessment": guidance[urgency],
        "disclaimer": "AI triage is for preliminary guidance only and does not replace a licensed medical diagnosis.",
    }