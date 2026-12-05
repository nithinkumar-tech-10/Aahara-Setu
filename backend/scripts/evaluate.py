"""Evaluate the saved model on the deterministic held-out training split."""
from pathlib import Path

import joblib
import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

BACKEND_DIR = Path(__file__).resolve().parents[1]
ML_DIR = BACKEND_DIR / "ml"
FEATURE_COLUMNS = [
    "customer_count", "expected_demand", "preparation_kg", "temperature",
    "is_weekend", "is_special_event", "food_item",
]


def evaluate(model=None):
    """Score the already-trained artifact; this function never fits a model."""
    data = pd.read_csv(ML_DIR / "food_waste_training_dataset.csv")
    features = joblib.load(ML_DIR / "model_features.pkl")
    target = data["predicted_waste_kg"]
    encoded = pd.get_dummies(data[FEATURE_COLUMNS], drop_first=True)
    encoded = encoded.reindex(columns=features, fill_value=0)
    _x_train, x_test, _y_train, y_test = train_test_split(
        encoded, target, test_size=0.2, random_state=42
    )

    if model is None:
        model = joblib.load(ML_DIR / "food_waste_model.pkl")
    prediction = model.predict(x_test)
    baseline = (
        data.loc[x_test.index, "preparation_kg"]
        - data.loc[x_test.index, "expected_demand"]
    ).clip(lower=0)

    return {
        "evaluation_split": "80/20 held-out split (random_state=42)",
        "held_out_rows": int(len(x_test)),
        "model_mae_kg": float(mean_absolute_error(y_test, prediction)),
        "model_r_squared": float(r2_score(y_test, prediction)),
        "baseline_mae_kg": float(mean_absolute_error(y_test, baseline)),
        "baseline_r_squared": float(r2_score(y_test, baseline)),
        "model_trained_on": "simulated",
        "disclaimer": "Metrics are from simulated training data and do not establish real-world accuracy.",
    }


if __name__ == "__main__":
    print(evaluate())
