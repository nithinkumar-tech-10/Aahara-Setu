import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
import joblib

# 1. Load the dataset
print("Loading dataset...")
df = pd.read_csv('food_waste_training_dataset.csv')
print(f"Total historical records: {len(df)}")

# 2. Select input features (X) and target (y)
feature_cols = [
    'customer_count',      # Number of students dining
    'expected_demand',     # Standard food demand (kg)
    'preparation_kg',      # Amount cooked (kg)
    'temperature',         # Outside temperature in °C
    'is_weekend',          # 1 for Sat/Sun, else 0
    'is_special_event'     # 1 for exams/fests/holidays, else 0
]

# Convert dish categories ('Biryani', 'Rice', etc.) into numbers
X = pd.get_dummies(df[feature_cols + ['food_item']], drop_first=True)
y = df['predicted_waste_kg']  # Target variable: leftover waste in kg

# Save feature column names so the prediction script knows the exact order
joblib.dump(list(X.columns), 'model_features.pkl')

# 3. 80% to train, 20% to test accuracy
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# 4. Train the model
print("\nTraining Random Forest model (100 Decision Trees)...")
model = RandomForestRegressor(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

# 5. Check accuracy on the held-out 20% (real numbers, measured now)
predictions = model.predict(X_test)
mae = mean_absolute_error(y_test, predictions)
r2 = r2_score(y_test, predictions)

# Simple baseline for comparison: waste = planned minus expected (never below 0)
baseline = (X_test['preparation_kg'] - X_test['expected_demand']).clip(lower=0)
base_mae = mean_absolute_error(y_test, baseline)
base_r2 = r2_score(y_test, baseline)

print("\n" + "="*40)
print("TRAINING FINISHED SUCCESSFULLY!")
print("="*40)
print(f"Random Forest : MAE {mae:.3f} kg | R2 {r2:.3f}  (held-out 20%)")
print(f"Simple rule   : MAE {base_mae:.3f} kg | R2 {base_r2:.3f}  (planned - expected)")
print("NOTE: the training data is SIMULATED, not real mess logs. Say so when presenting.")

# 6. Save the trained model file
joblib.dump(model, 'food_waste_model.pkl')
print("\nTrained model saved as: 'food_waste_model.pkl'")