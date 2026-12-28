"""Assumed feature extraction: pairwise 3D distances among 21 MediaPipe landmarks.
VERIFY this matches the exact process used to create sign_data.csv before trusting predictions.
"""
from itertools import combinations
import numpy as np

PAIRS = list(combinations(range(21), 2))

def landmarks_to_features(landmarks):
    points = np.asarray(landmarks, dtype=np.float32)
    if points.shape != (21, 3):
        raise ValueError(f"Expected (21, 3), got {points.shape}")
    return np.asarray(
        [np.linalg.norm(points[i] - points[j]) for i, j in PAIRS],
        dtype=np.float32
    )
