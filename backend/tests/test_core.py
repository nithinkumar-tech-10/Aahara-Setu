from datetime import datetime, timezone

from app.auth import public_profile
from app.matching import geohash_neighborhood, haversine_km, is_expired, radius_for_elapsed_minutes
from app.ml import food_item_for_dish
from app.trace import verify_chain
import hashlib
import json
import pandas as pd
from app.ml import WasteModel
from app.schemas import PredictionInput, GroceryInput
from fastapi.testclient import TestClient
from app import main as api
from app.auth import current_user


def test_food_item_dish_rules():
    assert food_item_for_dish("Veg Biryani", "Biryanis") == "Biryani"
    assert food_item_for_dish("Plain Rice", "Rice & Biryani") == "Rice"
    assert food_item_for_dish("Poha", "Snacks & Breakfast") is None


def test_radius_escalation():
    assert radius_for_elapsed_minutes(0) == 1
    assert radius_for_elapsed_minutes(15) == 3
    assert radius_for_elapsed_minutes(30) == 5


def test_expiry_boundary_is_lazy_and_deterministic():
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    assert is_expired(now - timedelta(seconds=1), now)
    assert not is_expired(now + timedelta(seconds=1), now)


def test_haversine_distance():
    assert haversine_km(0, 0, 0, 1) == pytest.approx(111.195, abs=.1)


def test_geohash_neighborhood_contains_center_and_neighbors():
    cells = geohash_neighborhood(12.9716, 77.5946)
    assert len(cells) == 9
    assert "tdr1v" in cells


def test_government_id_masking():
    profile = public_profile("receiver-1", {"role": "receiver", "govIdNumber": "AB12345678"})
    assert profile["govIdMasked"].endswith("5678")
    assert "govIdNumber" not in profile


def test_hash_chain_verification_and_tamper_detection():
    previous = "0" * 64
    entry = {"donationId": "d1", "event": "listed", "actorId": "p1",
             "timestamp": datetime.now(timezone.utc).isoformat(), "prevHash": previous}
    canonical = json.dumps(entry, sort_keys=True, separators=(",", ":"))
    entry["hash"] = hashlib.sha256((previous + canonical).encode()).hexdigest()
    assert verify_chain([entry])
    entry["event"] = "changed"
    assert not verify_chain([entry])


import pytest


def test_ratio_mapped_model_caps_training_inputs():
    class StubModel:
        def predict(self, frame):
            assert frame.loc[0, "customer_count"] == 140
            assert frame.loc[0, "preparation_kg"] < 140
            return [2.0]

    engine = WasteModel.__new__(WasteModel)
    engine.features = ["customer_count", "expected_demand", "preparation_kg", "temperature", "is_weekend", "is_special_event", "food_item_Rice"]
    engine.model = StubModel()
    engine.demand_per_customer = {"Rice": .25}
    engine.ingredients = pd.DataFrame([{"Dish": "Rice", "Serving_Portion_Grams": 220,
                                       "Raw_Grams_Per_Person": 150, "Ingredient": "rice",
                                       "Category": "grain", "Catering_Preparation_Notes": "wash",
                                       "Cooked_Yield_100_Diners_KG": 30}])
    result = engine.predict(PredictionInput(dish="Rice", category="Rice & Biryani", diners=5000, planned_kg=1100,
                                            temperature=25, is_weekend=False, is_special_event=False))
    assert result["expected_consumption_kg"] == pytest.approx(1100)
    assert result["extrapolated"] is True
    assert result["model_trained_on"] == "simulated"


def test_rice_100_diners_planned_25_expected_22():
    class StubModel:
        def predict(self, frame):
            assert frame.loc[0, "customer_count"] == 100
            return [2.0]

    engine = WasteModel.__new__(WasteModel)
    engine.features = ["customer_count", "expected_demand", "preparation_kg", "temperature", "is_weekend", "is_special_event", "food_item_Rice"]
    engine.model = StubModel()
    engine.demand_per_customer = {"Rice": .25}
    engine.ingredients = pd.DataFrame([{"Dish": "Rice", "Serving_Portion_Grams": 220,
                                       "Raw_Grams_Per_Person": 150, "Ingredient": "rice", "Category": "grain",
                                       "Catering_Preparation_Notes": "wash", "Cooked_Yield_100_Diners_KG": 30}])
    result = engine.predict(PredictionInput(dish="Rice", category="Rice & Biryani", diners=100, planned_kg=25,
                                            temperature=25, is_weekend=False, is_special_event=False))
    assert result["expected_consumption_kg"] == pytest.approx(22)
    assert result["status"] == "overcooking"


def test_grocery_total_uses_per_person_grams():
    engine = WasteModel.__new__(WasteModel)
    engine.ingredients = pd.DataFrame([{"Dish": "Gobi Manchurian", "Serving_Portion_Grams": 250,
                                       "Raw_Grams_Per_Person": 17, "Ingredient": "Cornflour",
                                       "Ingredient_Category": "flour", "Catering_Preparation_Notes": "coat",
                                       "Cooked_Yield_100_Diners_KG": 30}])
    result = engine.grocery(GroceryInput(dish="Gobi Manchurian", diners=100))
    assert result["ingredients"][0]["total_kg"] == 1.7


def test_saved_model_handles_rice_100_diners_without_extrapolating():
    engine = WasteModel()
    result = engine.predict(PredictionInput(
        dish="Curd Rice (Thayir Sadam)", diners=100, planned_kg=25,
    ))
    assert result["expected_consumption_kg"] == pytest.approx(22)
    assert isinstance(result["predicted_waste_kg"], float)
    assert result["extrapolated"] is False


def test_saved_model_marks_5000_diners_as_extrapolated():
    engine = WasteModel()
    result = engine.predict(PredictionInput(
        dish="Curd Rice (Thayir Sadam)", diners=5000, planned_kg=1100,
    ))
    assert result["extrapolated"] is True


def test_gobi_gravy_cornflour_total_uses_csv_grams_per_person():
    engine = WasteModel()
    result = engine.grocery(GroceryInput(dish="Gobi Manchurian Gravy", diners=100))
    cornflour = next(item for item in result["ingredients"] if "cornflour" in item["ingredient_name"].casefold())
    assert cornflour["grams_per_person"] == 18
    assert cornflour["total_kg"] == cornflour["grams_per_person"] * 100 / 1000
    assert cornflour["total_kg"] != 65


def test_snack_without_model_mapping_uses_rule_based_prediction():
    engine = WasteModel()
    result = engine.predict(PredictionInput(
        dish="Punjabi Samosa", diners=100, planned_kg=40,
    ))
    assert result["method"] == "rule-based"


def test_prediction_clips_negative_model_output():
    class NegativeModel:
        def predict(self, frame):
            return [-4.0]

    engine = WasteModel.__new__(WasteModel)
    engine.features = ["customer_count", "expected_demand", "preparation_kg", "temperature",
                       "is_weekend", "is_special_event", "food_item_Rice"]
    engine.model = NegativeModel()
    engine.demand_per_customer = {"Rice": .25}
    engine.ingredients = pd.DataFrame([{"Dish": "Rice", "Category": "Rice & Biryani",
                                       "Serving_Portion_Grams": 220, "Raw_Grams_Per_Person": 150,
                                       "Ingredient": "Rice", "Catering_Preparation_Notes": "wash",
                                       "Cooked_Yield_100_Diners_KG": 30}])
    result = engine.predict(PredictionInput(dish="Rice", diners=100, planned_kg=22))
    assert result["predicted_waste_kg"] == 0


def test_provider_ml_routes_return_expected_api_shapes():
    old_model, old_loader = api.model, api.load_assets
    api.model = WasteModel()
    api.load_assets = lambda: None
    api.app.dependency_overrides[current_user] = lambda: {"uid": "provider-test", "role": "provider"}
    try:
        with TestClient(api.app) as client:
            dishes = client.get("/dishes")
            prediction = client.post("/predict-waste", json={
                "dish": "Curd Rice (Thayir Sadam)", "diners": 100, "planned_kg": 25,
            })
            groceries = client.post("/grocery-list", json={
                "dish": "Gobi Manchurian Gravy", "diners": 100,
            })
            model_info = client.get("/model-info")
        assert dishes.status_code == 200 and len(dishes.json()) == 100
        assert set(dishes.json()[0]) == {"name", "category", "portion_grams", "model_supported"}
        assert prediction.status_code == 200
        assert prediction.json()["model_trained_on"] == "simulated"
        assert groceries.status_code == 200
        cornflour = next(item for item in groceries.json()["ingredients"] if "cornflour" in item["ingredient_name"].casefold())
        assert cornflour["total_kg"] == 1.8
        assert model_info.status_code == 200
        assert model_info.json()["model_mae_kg"] == pytest.approx(0.464238, abs=0.001)
        assert model_info.json()["model_r_squared"] == pytest.approx(0.951667, abs=0.001)
    finally:
        api.app.dependency_overrides.pop(current_user, None)
        api.model, api.load_assets = old_model, old_loader


def test_prediction_routes_require_provider_authentication():
    old_model, old_loader = api.model, api.load_assets
    api.model = WasteModel()
    api.load_assets = lambda: None
    try:
        with TestClient(api.app) as client:
            response = client.get("/dishes")
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"
    finally:
        api.model, api.load_assets = old_model, old_loader


def test_health_endpoint_responds_without_loading_missing_assets():
    old_model, old_loader = api.model, api.WasteModel
    api.WasteModel = lambda: object()
    try:
        with TestClient(api.app) as client:
            response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "model_loaded": True}
    finally:
        api.model, api.WasteModel = old_model, old_loader
