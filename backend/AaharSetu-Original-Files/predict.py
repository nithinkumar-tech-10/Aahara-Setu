import pandas as pd
import joblib

# 1. Load the trained model and feature structure
print("Loading trained AI model...")
model = joblib.load('food_waste_model.pkl')
feature_cols = joblib.load('model_features.pkl')

def get_kitchen_recommendation(diners, planned_prep_kg, dish_name, temperature=28.0, is_weekend=0, is_special_event=0):
    # Standard baseline demand (~220g per student)
    expected_demand = diners * 0.22

    # Prepare input dataframe
    input_df = pd.DataFrame([{
        'customer_count': diners,
        'expected_demand': expected_demand,
        'preparation_kg': planned_prep_kg,
        'temperature': temperature,
        'is_weekend': is_weekend,
        'is_special_event': is_special_event,
        'food_item': dish_name
    }])

    # One-hot encode and align columns to match training schema
    encoded_input = pd.get_dummies(input_df)
    encoded_input = encoded_input.reindex(columns=feature_cols, fill_value=0)

    # Predict waste
    predicted_waste = model.predict(encoded_input)[0]
    predicted_waste = max(0.0, predicted_waste)

    print("\n" + "="*50)
    print(f"📊 AAHARSETU AI KITCHEN REPORT: {dish_name.upper()}")
    print("="*50)
    print(f"👥 Expected Student Headcount:   {diners} students")
    print(f"🥘 Chef's Planned Cooking:       {planned_prep_kg:.1f} kg")
    print(f"🍽️ Actual Consumption Demand:    {expected_demand:.1f} kg")
    print(f"⚠️ Predicted Leftover Waste:     {predicted_waste:.2f} kg")
    print("-" * 50)

    # Decision logic
    if predicted_waste > 3.0:
        recommended_cooking = max(expected_demand + 1.0, planned_prep_kg - predicted_waste)
        savings_kg = planned_prep_kg - recommended_cooking
        print(f"🚨 OVERCOOKING ALERT!")
        print(f"👉 AI Recommendation: Cook only {recommended_cooking:.1f} kg (Reduce batch by {savings_kg:.1f} kg).")
        print(f"💰 Estimated Grocery Savings: ₹{savings_kg * 45:.0f} on this meal alone!")
    else:
        print("✅ OPTIMAL PREPARATION: Cooking batch closely matches dining demand.")
    print("="*50 + "\n")

# --- TEST SCENARIO ---
# A mess manager plans to cook 55 kg of Rice for 160 students on a Friday
get_kitchen_recommendation(diners=160, planned_prep_kg=55.0, dish_name="Rice")