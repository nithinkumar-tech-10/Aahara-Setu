"""Compatibility imports for the ML service stored in the flat backend/ml folder."""

from ml.service import INGREDIENT_FILE, MODEL_FILE, TRAINING_FILE, WasteModel, food_item_for_dish

__all__ = ["INGREDIENT_FILE", "MODEL_FILE", "TRAINING_FILE", "WasteModel", "food_item_for_dish"]
