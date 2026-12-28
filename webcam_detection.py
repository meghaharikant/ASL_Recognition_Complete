import cv2, joblib, numpy as np, pandas as pd
import mediapipe as mp
from collections import deque, Counter
from feature_extraction import landmarks_to_features

artifact = joblib.load("models/asl_model.pkl")
model, cols = artifact["model"], artifact["feature_columns"]
if len(cols) != 210:
    raise RuntimeError("Expected 210 trained features.")

mp_hands = mp.solutions.hands
draw = mp.solutions.drawing_utils
history = deque(maxlen=7)
cap = cv2.VideoCapture(0)
if not cap.isOpened():
    raise RuntimeError("Webcam unavailable. Check permissions.")

try:
    with mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7,
                        min_tracking_confidence=0.7) as hands:
        while True:
            ok, frame = cap.read()
            if not ok: break
            frame = cv2.flip(frame, 1)
            result = hands.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            text = "Show one hand"
            if result.multi_hand_landmarks:
                hand = result.multi_hand_landmarks[0]
                draw.draw_landmarks(frame, hand, mp_hands.HAND_CONNECTIONS)
                pts = [[p.x, p.y, p.z] for p in hand.landmark]
                feat = landmarks_to_features(pts)
                row = pd.DataFrame([feat], columns=cols)
                pred = str(model.predict(row)[0])
                history.append(pred)
                stable = Counter(history).most_common(1)[0][0]
                conf = float(np.max(model.predict_proba(row)[0])) if hasattr(model, "predict_proba") else None
                text = stable + (f" ({conf*100:.1f}%)" if conf is not None else "")
            cv2.putText(frame, text, (25, 55), cv2.FONT_HERSHEY_SIMPLEX,
                        1.1, (0, 220, 0), 3)
            cv2.imshow("ASL Recognition - press Q to quit", frame)
            if cv2.waitKey(1) & 0xFF == ord("q"): break
finally:
    cap.release()
    cv2.destroyAllWindows()
