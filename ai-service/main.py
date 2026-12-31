from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import RandomForestRegressor
import pandas as pd
import numpy as np
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import os

app = FastAPI(title="CrimeGuard AI Prediction Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class PredictionRequest(BaseModel):
    location: str
    time: str

class RadiusRequest(BaseModel):
    lat: float
    lng: float
    radius_km: float = 2.0  # Default 2 km (supports 1.0, 2.0, or any km value)

ai_model = RandomForestRegressor(n_estimators=100, random_state=42)
area_mapping = {}
heatmap_cache = []
crime_df = None

@app.on_event("startup")
def train_model():
    global area_mapping, heatmap_cache, crime_df
    print("\n🧠 [AI ENGINE] Booting up and loading real dataset...")

    file_path = 'karachi_crime_dataset_final.csv'
    if not os.path.exists(file_path):
        print(f"❌ ERROR: Cannot find {file_path} in the ai-service folder!")
        return

    df = pd.read_csv(file_path)
    crime_df = df  # Keep full 60,000 rows in memory for instant radius queries

    # 1. Build town-to-code lookup for predictions
    unique_areas = df[['town', 'area_code']].drop_duplicates()
    area_mapping = dict(zip(unique_areas['town'].str.upper(), unique_areas['area_code']))

    # 2. Pre-aggregate 60,000 rows into 210 highly specific subdivisions
    grouped = df.groupby(['subdivision', 'town', 'area_code']).agg(
        lat=('latitude', 'mean'),
        lng=('longitude', 'mean'),
        incidents=('incident_id', 'count'),
        avg_risk=('risk_score', 'mean'),
        dominant_level=('area_risk_level', lambda x: x.mode()[0]),
        top_crime=('crime_type', lambda x: x.mode()[0])
    ).reset_index()

    level_map = {'High': 'High', 'Medium': 'Moderate', 'Low': 'Low'}
    heatmap_cache = [
        {
            "id": index,
            "name": row['subdivision'],
            "town": row['town'],
            "lat": round(float(row['lat']), 5),
            "lng": round(float(row['lng']), 5),
            "risk": level_map.get(row['dominant_level'], 'Moderate'),
            "type": row['top_crime'],
            "incidents": int(row['incidents']),
            "avgScore": round(float(row['avg_risk']) * 10, 1),
            "radius": max(5, min(16, int(row['avg_risk'] * 2.2)))  # Scaled down for 210 distinct points
        }
        for index, row in grouped.iterrows()
    ]

    print(f"📊 [AI ENGINE] Aggregated {len(df)} records into {len(heatmap_cache)} Karachi districts.")
    print("⏳ [AI ENGINE] Training RandomForestRegressor model on real data...")

    # 3. Train Random Forest model
    X = df[['area_code', 'hour']]
    y = df['risk_score']
    ai_model.fit(X, y)
    print("✅ [AI ENGINE] Model trained successfully! Ready for live predictions & radius queries.\n")

@app.get("/heatmap-data")
def get_heatmap_data():
    return {"zones": heatmap_cache}

@app.post("/predict")
def predict_risk(req: PredictionRequest):
    hour = int(req.time.split(':')[0])
    search_loc = req.location.upper()

    loc_code = 17  # Default to Saddar if not matched
    for town_name, code in area_mapping.items():
        if town_name in search_loc or search_loc in town_name:
            loc_code = code
            break

    input_features = pd.DataFrame([[loc_code, hour]], columns=['area_code', 'hour'])
    predicted_score = float(ai_model.predict(input_features)[0])
    final_score = int(max(1, min(100, predicted_score * 10)))

    return {
        "location": req.location,
        "time": req.time,
        "ai_risk_score": final_score,
        "model_used": "RandomForestRegressor (Trained on karachi_crime_dataset_final.csv)"
    }

@app.post("/radius-crime")
def get_crime_in_radius(req: RadiusRequest):
    if crime_df is None or crime_df.empty:
        return {"error": "Dataset not loaded"}

    # Vectorized Haversine distance calculation (km) across all 60,000 rows
    earth_radius_km = 6371.0
    lat1 = np.radians(req.lat)
    lon1 = np.radians(req.lng)
    lat2 = np.radians(crime_df['latitude'].to_numpy())
    lon2 = np.radians(crime_df['longitude'].to_numpy())

    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin(dlon / 2.0) ** 2
    distances = earth_radius_km * 2 * np.arcsin(np.sqrt(a))

    nearby = crime_df[distances <= req.radius_km]
    count = int(len(nearby))

    if count == 0:
        return {
            "lat": req.lat,
            "lng": req.lng,
            "radius_km": req.radius_km,
            "incidents": 0,
            "avg_risk_score": 0,
            "top_crime": "None",
            "risk_level": "Low"
        }

    avg_risk = round(float(nearby['risk_score'].mean()) * 10, 1)
    top_crime = str(nearby['crime_type'].mode()[0])
    risk_level = "High" if avg_risk >= 65 else ("Moderate" if avg_risk >= 35 else "Low")

    return {
        "lat": req.lat,
        "lng": req.lng,
        "radius_km": req.radius_km,
        "incidents": count,
        "avg_risk_score": avg_risk,
        "top_crime": top_crime,
        "risk_level": risk_level
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)