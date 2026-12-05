"""Load and serve the saved food-waste model and recipe CSV."""
from __future__ import annotations

import logging
import re
import warnings
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import sklearn
from fastapi import HTTPException
from sklearn.exceptions import InconsistentVersionWarning

log = logging.getLogger("aaharsetu.ml")
ML_DIR = Path(__file__).resolve().parent
FEATURE_FILE = ML_DIR / "model_features.pkl"
MODEL_FILE = ML_DIR / "food_waste_model.pkl"
TRAINING_FILE = ML_DIR / "food_waste_training_dataset.csv"
INGREDIENT_FILE = ML_DIR / "indian_food_ingredient_breakdown_100.csv"
TRAIN_SCRIPT = ML_DIR / "train.py"
REQUIREMENTS_FILE = ML_DIR.parent / "requirements.txt"

MODEL_FEATURES = [
    "customer_count", "expected_demand", "preparation_kg", "temperature",
    "is_weekend", "is_special_event", "food_item_Chapati", "food_item_Curry",
    "food_item_Dal", "food_item_Dessert", "food_item_Pasta", "food_item_Rice",
    "food_item_Salad",
]
SUPPORTED_FOOD_ITEMS = (
    "Biryani", "Chapati", "Curry", "Dal", "Dessert", "Pasta", "Rice", "Salad",
)

_COLUMN_ALIASES = {
    "Dish_Name": ("Dish_Name", "Dish", "dish"),
    "Category": ("Category", "category"),
    "Serving_Portion_Grams": ("Serving_Portion_Grams", "servingGrams"),
    "Raw_Grams_Per_Person": ("Raw_Grams_Per_Person", "RawGramsPerPerson"),
    "Cooked_Yield_100_Diners_KG": ("Cooked_Yield_100_Diners_KG", "cookedYieldPer100Kg"),
    "Ingredient_Name": ("Ingredient_Name", "Ingredient", "ingredient"),
    "Ingredient_Category": ("Ingredient_Category", "category"),
    "Catering_Preparation_Notes": ("Catering_Preparation_Notes", "PrepNote", "prepNote"),
}

_DISH_ALIASES = {
    "veg dum biryani": "Vegetable Dum Biryani",
}


def _column(frame: pd.DataFrame, name: str) -> str:
    for candidate in _COLUMN_ALIASES.get(name, (name,)):
        if candidate in frame.columns:
            return candidate
    raise RuntimeError(f"Recipe data is missing the required '{name}' column.")


def _normalize_name(value: Any) -> str:
    # Parenthetical serving notes in the source/legacy dish lists are not part
    # of the recipe name (e.g. "Rasgulla (2 Pieces/Person)").
    value = re.sub(r"\([^)]*\)", " ", str(value).casefold())
    return " ".join(re.findall(r"[a-z0-9]+", value))


def food_item_for_dish(name: str, category: str = "") -> str | None:
    lowered = str(name).casefold()
    if "biryani" in lowered:
        return "Biryani"
    return {
        "rice & biryani": "Rice",
        "dal & lentils": "Dal",
        "breads & staples": "Chapati",
        "vegetarian curry": "Curry",
        "non-veg curry": "Curry",
        "sweets & desserts": "Dessert",
    }.get(str(category).casefold())


def _load_pickle(path: Path) -> tuple[Any, str | None]:
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", InconsistentVersionWarning)
        value = joblib.load(path)

    stored_version = next(
        (
            warning.message.original_sklearn_version
            for warning in caught
            if isinstance(warning.message, InconsistentVersionWarning)
        ),
        None,
    )
    return value, stored_version


def _pinned_sklearn_version() -> str | None:
    for line in REQUIREMENTS_FILE.read_text(encoding="utf-8").splitlines():
        name, separator, version = line.partition("==")
        if separator and name.strip().casefold() == "scikit-learn":
            return version.strip()
    return None


class WasteModel:
    """Inference service for the checked-in Random Forest and recipe table."""

    def __init__(self) -> None:
        required = (FEATURE_FILE, MODEL_FILE, TRAINING_FILE, INGREDIENT_FILE, TRAIN_SCRIPT)
        missing = [str(path) for path in required if not path.is_file()]
        if missing:
            raise RuntimeError("Required ML file(s) missing: " + ", ".join(missing))

        self.features, _ = _load_pickle(FEATURE_FILE)
        self.model, self.model_sklearn_version = _load_pickle(MODEL_FILE)
        self.installed_sklearn_version = sklearn.__version__
        self.pinned_sklearn_version = _pinned_sklearn_version()
        if self.model_sklearn_version:
            log.info(
                "Loaded food-waste model created with scikit-learn %s (installed: %s).",
                self.model_sklearn_version,
                self.installed_sklearn_version,
            )
            if self.model_sklearn_version != self.installed_sklearn_version:
                log.warning(
                    "The saved model uses scikit-learn %s but the runtime uses %s; predictions may differ.",
                    self.model_sklearn_version,
                    self.installed_sklearn_version,
                )
        else:
            log.warning(
                "The saved pickle does not contain scikit-learn version metadata. "
                "Project pin: %s; installed runtime: %s. Verify model compatibility.",
                self.pinned_sklearn_version or "not pinned",
                self.installed_sklearn_version,
            )
            if self.pinned_sklearn_version and self.installed_sklearn_version != self.pinned_sklearn_version:
                log.warning(
                    "Installed scikit-learn %s differs from the backend pin %s.",
                    self.installed_sklearn_version,
                    self.pinned_sklearn_version,
                )

        self.training = pd.read_csv(TRAINING_FILE)
        self.ingredients = pd.read_csv(INGREDIENT_FILE)
        self._validate_files()

        ratios = self.training["expected_demand"] / self.training["customer_count"]
        self.demand_per_customer = (
            self.training.assign(_demand_per_customer=ratios)
            .groupby("food_item")["_demand_per_customer"]
            .mean()
            .to_dict()
        )
        missing_items = sorted(set(SUPPORTED_FOOD_ITEMS) - set(self.demand_per_customer))
        if missing_items:
            raise RuntimeError("Training CSV has no demand ratios for: " + ", ".join(missing_items))

    def _validate_files(self) -> None:
        training_columns = {
            "food_item", "customer_count", "expected_demand", "preparation_kg",
            "temperature", "is_weekend", "is_special_event", "predicted_waste_kg",
        }
        absent_training = sorted(training_columns - set(self.training.columns))
        if absent_training:
            raise RuntimeError("Training CSV is missing columns: " + ", ".join(absent_training))
        recipe_columns = (
            "Dish_Name", "Category", "Serving_Portion_Grams", "Raw_Grams_Per_Person",
            "Cooked_Yield_100_Diners_KG", "Ingredient_Name", "Ingredient_Category",
            "Catering_Preparation_Notes",
        )
        for name in recipe_columns:
            _column(self.ingredients, name)
        if list(self.features) != MODEL_FEATURES:
            raise RuntimeError(
                "model_features.pkl does not match the trained 13-column feature schema. "
                "Expected: " + ", ".join(MODEL_FEATURES)
            )

    def _recipe_rows(self, dish: str) -> pd.DataFrame:
        dish_column = _column(self.ingredients, "Dish_Name")
        wanted = _normalize_name(dish)
        names = self.ingredients[dish_column].map(_normalize_name)
        alias = _DISH_ALIASES.get(wanted)
        rows = self.ingredients.loc[names == (_normalize_name(alias) if alias else wanted)]

        # The existing frontend's 100-dish labels often omit descriptive
        # parentheticals present in the CSV. Also accept unambiguous prefix
        # matches such as "Gobi Manchurian" -> "Gobi Manchurian Gravy".
        if rows.empty:
            matching = [name for name in names.unique() if name.startswith(wanted + " ")]
            if len(matching) == 1:
                rows = self.ingredients.loc[names == matching[0]]
        if rows.empty:
            raise HTTPException(
                status_code=404,
                detail={"error": {"code": "dish_not_found", "message": f"Dish '{dish}' is not in the recipe dataset."}},
            )
        return rows

    def dishes(self) -> list[dict[str, Any]]:
        dish_column = _column(self.ingredients, "Dish_Name")
        category_column = _column(self.ingredients, "Category")
        portion_column = _column(self.ingredients, "Serving_Portion_Grams")
        unique = self.ingredients.drop_duplicates(dish_column)
        result = []
        for _, row in unique.iterrows():
            name = str(row[dish_column])
            category = str(row[category_column])
            result.append({
                "name": name,
                "category": category,
                "portion_grams": float(row[portion_column]),
                "model_supported": food_item_for_dish(name, category) is not None,
            })
        return result

    def info(self) -> dict[str, Any]:
        return {
            "model": "RandomForestRegressor",
            "model_trained_on": "simulated",
            "model_sklearn_version": self.model_sklearn_version or "not embedded in pickle",
            "pinned_sklearn_version": self.pinned_sklearn_version,
            "installed_sklearn_version": self.installed_sklearn_version,
            "supported_food_items": list(SUPPORTED_FOOD_ITEMS),
            "demand_per_customer": self.demand_per_customer,
            "disclaimer": "Standard estimate from a model trained on simulated data.",
        }

    def predict(self, request: Any) -> dict[str, Any]:
        rows = self._recipe_rows(request.dish)
        portion_col = _column(self.ingredients, "Serving_Portion_Grams")
        category_col = _column(self.ingredients, "Category")
        recipe_category = str(rows.iloc[0][category_col])
        # Optional category supports older clients, but the recipe CSV is the
        # source of truth for the category when the input omits it.
        portion_grams = float(rows.iloc[0][portion_col])
        expected_kg = float(request.diners) * portion_grams / 1000.0
        if expected_kg <= 0:
            raise HTTPException(status_code=422, detail={"error": {"code": "invalid_portion", "message": "The recipe portion must be greater than zero."}})

        planned_kg = float(request.planned_kg)
        food_item = food_item_for_dish(str(rows.iloc[0][_column(self.ingredients, "Dish_Name")]), recipe_category)
        if food_item is None:
            food_item = food_item_for_dish(request.dish, getattr(request, "category", ""))
        extrapolated = False
        if food_item is None:
            predicted_waste = max(0.0, planned_kg - expected_kg)
            method = "rule-based"
        else:
            cust = min(140, max(70, int(request.diners)))
            model_expected = cust * float(self.demand_per_customer[food_item])
            ratio = planned_kg / expected_kg
            model_input = pd.DataFrame([{
                "customer_count": cust,
                "expected_demand": model_expected,
                "preparation_kg": model_expected * ratio,
                "temperature": float(request.temperature),
                "is_weekend": int(bool(request.is_weekend)),
                "is_special_event": int(bool(request.is_special_event)),
                "food_item": food_item,
            }])
            encoded = pd.get_dummies(model_input).reindex(columns=self.features, fill_value=0)
            model_waste = max(0.0, float(self.model.predict(encoded)[0]))
            predicted_waste = max(0.0, model_waste * (expected_kg / model_expected))
            extrapolated = int(request.diners) < 70 or int(request.diners) > 140 or ratio > 1.45 or ratio < 0.7
            method = "model"

        tolerance = max(0.5, expected_kg * 0.02)
        recommended = expected_kg
        excess_or_deficit = 0.0
        savings = 0.0
        if planned_kg > expected_kg + tolerance:
            status = "overcooking"
            recommended = expected_kg + 0.8 * tolerance
            excess_or_deficit = planned_kg - recommended
            raw_col = _column(self.ingredients, "Raw_Grams_Per_Person")
            raw_per_cooked = float(rows[raw_col].sum()) / portion_grams
            savings = excess_or_deficit * raw_per_cooked * float(request.price_per_raw_kg)
        elif planned_kg < expected_kg - tolerance:
            status = "shortage"
            excess_or_deficit = expected_kg - planned_kg
        else:
            status = "balanced"

        return {
            "expected_consumption_kg": round(expected_kg, 2),
            "predicted_waste_kg": round(max(0.0, predicted_waste), 2),
            "status": status,
            "recommended_batch_kg": round(recommended, 2),
            "excess_or_deficit_kg": round(max(0.0, excess_or_deficit), 2),
            "estimated_savings_inr": round(savings, 2),
            "method": method,
            "extrapolated": bool(extrapolated),
            "model_trained_on": "simulated",
            "disclaimer": "Standard estimate from a model trained on simulated data. Adjust to your kitchen.",
        }

    def grocery(self, request: Any) -> dict[str, Any]:
        rows = self._recipe_rows(request.dish)
        raw_col = _column(self.ingredients, "Raw_Grams_Per_Person")
        name_col = _column(self.ingredients, "Ingredient_Name")
        category_col = _column(self.ingredients, "Ingredient_Category")
        notes_col = _column(self.ingredients, "Catering_Preparation_Notes")
        yield_col = _column(self.ingredients, "Cooked_Yield_100_Diners_KG")
        ingredients = []
        raw_total_kg = 0.0
        for _, row in rows.iterrows():
            grams = float(row[raw_col])
            total_kg = grams * int(request.diners) / 1000.0
            raw_total_kg += total_kg
            ingredients.append({
                "ingredient_name": str(row[name_col]),
                "category": str(row[category_col]),
                "grams_per_person": grams,
                "total_kg": total_kg,
                "prep_note": str(row[notes_col]),
                "check_quantity": grams > 400,
            })
        cooked_target_kg = float(rows.iloc[0][yield_col]) * int(request.diners) / 100.0
        return {
            "dish": str(rows.iloc[0][_column(self.ingredients, "Dish_Name")]),
            "diners": int(request.diners),
            "ingredients": ingredients,
            "raw_total_kg": raw_total_kg,
            "cooked_target_kg": cooked_target_kg,
            "hydration_liters": max(0.0, cooked_target_kg - raw_total_kg),
        }
