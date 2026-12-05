AAHARSETU - YOUR ORIGINAL FILES (Track 1 updated, Track 2 unchanged)
====================================================================
Open Command Prompt (cmd) INSIDE this folder (the folder that contains train.py):
  File Explorer -> open the folder -> click the address bar -> type cmd -> Enter

1) Install libraries (once):
     pip install -r requirements.txt

2) Create the food-waste model files (about 10 seconds):
     python train.py
   This creates food_waste_model.pkl and model_features.pkl.
   (If you already have your own food_waste_model.pkl, you can skip this step.)

3) Run the app:
     streamlit run app_ui.py
   Press Ctrl+C in cmd to stop it.

OPTIONAL
   python predict.py                  quick test of the waste model
   python train_ingredient_model.py   retrains the ingredient model (the app no longer needs it)

FILES
   app_ui.py   Track 1 updated, Track 2 exactly as you gave it
   train.py, predict.py, train_ingredient_model.py, *.pkl, *.csv   your original files
