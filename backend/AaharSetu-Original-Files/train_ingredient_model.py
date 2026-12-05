import os
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

# ---------------------------------------------------------
# 1. LOAD INGREDIENT BREAKDOWN DATASET
# ---------------------------------------------------------
DATASET_PATH = 'indian_food_ingredient_breakdown_100.csv'

if not os.path.exists(DATASET_PATH):
  raise FileNotFoundError(
      f"❌ '{DATASET_PATH}' not found! Place the CSV in the same folder as this"
      ' script.'
  )

print(f'📂 Loading recipe dataset from {DATASET_PATH}...')
df = pd.read_csv(DATASET_PATH)
print(f'✅ Loaded {len(df)} ingredient records across 100 authentic dishes.')

# ---------------------------------------------------------
# 2. DEFINE FEATURES & TARGET
# ---------------------------------------------------------
FEATURE_COLS = [
    'Dish_Name',
    'Category',
    'Cuisine_Region',
    'Ingredient_Name',
    'Ingredient_Category',
    'Serving_Portion_Grams',
    'Cooked_Yield_100_Diners_KG',
]
TARGET_COL = 'Raw_Grams_Per_Person'

X = df[FEATURE_COLS].copy()
y = df[TARGET_COL].copy()

# ---------------------------------------------------------
# 3. ENCODING
# ---------------------------------------------------------
print(
    '⚙️ One-Hot Encoding categorical features (Dishes, Ingredients,'
    ' Cuisines)...'
)
X_encoded = pd.get_dummies(X, drop_first=False)
model_features = X_encoded.columns.tolist()

# ---------------------------------------------------------
# 4. TRAIN / TEST SPLIT
# ---------------------------------------------------------
X_train, X_test, y_train, y_test = train_test_split(
    X_encoded, y, test_size=0.15, random_state=42
)
print(
    f'📊 Training samples: {X_train.shape[0]} | Validation samples:'
    f' {X_test.shape[0]}'
)

# ---------------------------------------------------------
# 5. MODEL TRAINING (Random Forest Regressor)
# ---------------------------------------------------------
print('🌲 Training Random Forest Ingredient Regressor (100 Trees)...')
model = RandomForestRegressor(
    n_estimators=100,
    max_depth=18,
    min_samples_split=2,
    random_state=42,
    n_jobs=-1,
)

model.fit(X_train, y_train)
print('✅ Training finished successfully!')

# ---------------------------------------------------------
# 6. EVALUATION
# ---------------------------------------------------------
y_pred = model.predict(X_test)
mae = mean_absolute_error(y_test, y_pred)
rmse = np.sqrt(mean_squared_error(y_test, y_pred))
r2 = r2_score(y_test, y_pred)

print('\n' + '=' * 55)
print('📈 MODEL PERFORMANCE ON INGREDIENT RATIOS:')
print('=' * 55)
print(f'  • R² Score (Variance Explained) : {r2:.4f} ({r2*100:.2f}%)')
print(f'  • Mean Absolute Error (MAE)     : {mae:.2f} grams per person')
print(f'  • Root Mean Squared Error (RMSE): {rmse:.2f} grams per person')
print('=' * 55)

# ---------------------------------------------------------
# 7. SAVE ARTIFACTS
# ---------------------------------------------------------
MODEL_FILE = 'ingredient_model.pkl'
FEATURES_FILE = 'ingredient_features.pkl'

joblib.dump(model, MODEL_FILE)
joblib.dump(model_features, FEATURES_FILE)

print(f'\n💾 Saved artifacts:')
print(f'  1. {MODEL_FILE}')
print(f'  2. {FEATURES_FILE}')

# ---------------------------------------------------------
# 8. VERIFICATION TEST: Chicken Biryani for 100 Diners
# ---------------------------------------------------------
print('\n🧪 Live Test: ML Prediction for Chicken Biryani (100 Diners):')
test_dish = 'Chicken Biryani'
diners = 100

dish_rows = df[df['Dish_Name'].str.lower() == test_dish.lower()].copy()
dish_encoded = pd.get_dummies(dish_rows[FEATURE_COLS]).reindex(
    columns=model_features, fill_value=0
)
predicted_grams = model.predict(dish_encoded)

test_results = pd.DataFrame({
    'Ingredient': dish_rows['Ingredient_Name'],
    'Predicted_Grams_Per_Person': np.round(predicted_grams, 1),
    'Required_for_100_Diners_KG': np.round(predicted_grams * diners / 1000.0, 2),
})

print(test_results.to_string(index=False))
print('\n🎉 Model is ready to be used in your Streamlit application!')