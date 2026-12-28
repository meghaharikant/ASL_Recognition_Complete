import os, json, joblib
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

DATA = "dataset/sign_data.csv"
os.makedirs("models", exist_ok=True)
df = pd.read_csv(DATA)
if "Sign" not in df.columns:
    raise ValueError("CSV must contain target column 'Sign'.")

cols = sorted([c for c in df.columns if c.startswith("Distance_")],
              key=lambda c: int(c.split("_")[-1]))
if len(cols) != 210:
    raise ValueError(f"Expected 210 Distance_* columns; found {len(cols)}.")

X = df[cols].apply(pd.to_numeric, errors="coerce")
y = df["Sign"].astype(str).str.strip()
if X.isna().any().any() or y.eq("").any():
    raise ValueError("Missing or invalid feature/label values found.")

print("Dataset:", df.shape)
print("Class counts:\n", y.value_counts().sort_index())
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

models = {
    "SVM": make_pipeline(StandardScaler(), SVC(
        kernel="rbf", C=10, probability=True, class_weight="balanced")),
    "RandomForest": RandomForestClassifier(
        n_estimators=400, random_state=42, class_weight="balanced", n_jobs=-1),
    "ExtraTrees": ExtraTreesClassifier(
        n_estimators=400, random_state=42, class_weight="balanced", n_jobs=-1)
}
scores = {}
for name, model in models.items():
    print(f"\nTraining {name}")
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    scores[name] = accuracy_score(y_test, pred)
    print("Accuracy:", round(scores[name] * 100, 2), "%")
    print(classification_report(y_test, pred, zero_division=0))
    labels = sorted(y.unique())
    cm = confusion_matrix(y_test, pred, labels=labels)
    plt.figure(figsize=(12, 10))
    sns.heatmap(cm, annot=True, fmt="d", xticklabels=labels,
                yticklabels=labels, cmap="Blues")
    plt.title(f"{name} Confusion Matrix")
    plt.xlabel("Predicted"); plt.ylabel("Actual"); plt.tight_layout()
    plt.savefig(f"models/{name.lower()}_confusion.png")
    plt.close()

best = max(scores, key=scores.get)
joblib.dump({
    "model": models[best],
    "feature_columns": cols,
    "classes": sorted(y.unique()),
    "best_model_name": best,
    "evaluation_accuracy": float(scores[best]),
    "feature_method_assumption": "Pairwise 3D Euclidean distances among 21 MediaPipe landmarks; verify against CSV-generation code."
}, "models/asl_model.pkl")
with open("models/evaluation.json", "w") as f:
    json.dump({k: float(v) for k, v in scores.items()}, f, indent=2)
print(f"\nBest model: {best} ({scores[best]*100:.2f}%)")
print("Saved models/asl_model.pkl")
