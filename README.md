<<<<<<< HEAD
# SignSense — ASL Recognition Project

## Included
- `dataset/sign_data.csv` (your uploaded dataset, if included)
- ML training: SVM, Random Forest, Extra Trees
- Python webcam app: OpenCV + MediaPipe
- FastAPI backend
- Responsive ASL recognition web app
- Sentence builder, practice mode, alphabet guide, and local analytics

## Critical feature-matching warning
The code assumes `Distance_0` through `Distance_209` are pairwise 3D Euclidean distances among MediaPipe's 21 hand landmarks, in index order, using x/y/z. This is a plausible interpretation of 210 features, but the CSV alone does not prove it. The original feature-generation script is needed to verify this. If it used 2D distances, normalization, another coordinate order, or another scale, update `feature_extraction.py`, `webcam_detection.py`, and the browser `features()` function consistently before trusting live predictions.

## Windows setup
```bash
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## Train
```bash
python train_model.py
```
Creates `models/asl_model.pkl`, `models/evaluation.json`, and confusion matrix images.

## Python webcam
```bash
python webcam_detection.py
```
Press Q to quit.

## Website + API
From the project root:
```bash
uvicorn backend.main:app --reload
```
Open `http://127.0.0.1:8000`.
API health: `http://127.0.0.1:8000/api/health`

The browser app includes live recognition, a sentence builder, alphabet handshape cues, target-letter practice, activity analytics, and project information. Recognition still uses the existing FastAPI `POST /api/predict` endpoint and saved `models/asl_model.pkl` artifact. The app expects the browser and API to be served from the same origin; camera access is available on localhost or over HTTPS.

Confirmed recognition history, sentence text, and practice attempts are saved in the current browser's local storage. Camera video is processed by MediaPipe in the browser and is not uploaded; only the 210 landmark-distance features needed for a prediction are sent to the local API. Use the Analytics page to view actual recorded events—new installations start with empty activity.

The alphabet guide provides simplified handshape illustrations and cues, not a substitute for ASL instruction. This project classifies isolated static handshapes; motion-based letters such as J and Z cannot be validated as full gestures by the current model.

## Limitations
- This recognizes isolated dataset labels; it is not full continuous ASL translation.
- Dataset labels are A-Z and Space only, not digits.
- A high random-split score is not proof of performance on unseen people.
- Test different people, lighting, camera angles and backgrounds.
- Before public deployment: restrict CORS to your domain, use HTTPS, add authentication/rate limits, and review camera/data privacy.
=======
# ASL_Recognition_Complete
Real-time ASL (American Sign Language) Recognition using Machine Learning, Python, OpenCV, and MediaPipe. Detects hand gestures through a webcam and converts recognized signs (A–Z and Space) into text.
>>>>>>> b020b9f877b4d41f36d0466a3b03a73e76c33f72
