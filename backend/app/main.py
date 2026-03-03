import os
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware

import requests

from .database import Base, engine, SessionLocal
from . import models, schemas, auth
from .auth import get_current_user
from .scoring import calculate_points

app = FastAPI()

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
origins = [frontend_url]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/register")
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    hashed = auth.hash_password(user.password)
    db_user = models.User(email=user.email, password=hashed)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"message": "User created"}

@app.post("/login", response_model=schemas.Token)
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()

    if not db_user or not auth.verify_password(user.password, db_user.password):
        raise HTTPException(status_code=400, detail="Invalid credentials")

    token = auth.create_access_token({"sub": db_user.email})
    return {"access_token": token, "token_type": "bearer"}

@app.get("/me")
def read_users_me(current_user: models.User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email
    }
    
@app.post("/admin/sync-season/{year}")
def sync_season(year: int):

    url = f"https://api.jolpi.ca/ergast/f1/{year}.json"

    response = requests.get(url)

    if response.status_code != 200:
        raise HTTPException(
            status_code=400,
            detail=f"Error fetching season: {response.status_code}"
        )

    data = response.json()

    try:
        races = data["MRData"]["RaceTable"]["Races"]
    except KeyError:
        raise HTTPException(status_code=500, detail="Unexpected API structure")

    db = SessionLocal()

    for race in races:
        existing = db.query(models.Race).filter(
            models.Race.season == year,
            models.Race.round == int(race["round"])
        ).first()

        if not existing:
            new_race = models.Race(
                season=year,
                round=int(race["round"]),
                name=race["raceName"],
                date=race["date"],
                has_sprint = "Sprint" in race
            )
            db.add(new_race)

    db.commit()
    db.close()

    return {"message": f"Season {year} synced successfully"}

@app.post("/admin/set-result/{race_id}")
def set_result(race_id: int, result_data: dict):
    db = SessionLocal()

    race = db.query(models.Race).filter(models.Race.id == race_id).first()
    if not race:
        db.close()
        raise HTTPException(status_code=404, detail="Race not found")

    # Evitar duplicado
    existing = db.query(models.Result).filter(models.Result.race_id == race_id).first()
    if existing:
        db.close()
        raise HTTPException(status_code=400, detail="Result already exists")

    result = models.Result(race_id=race_id, **result_data)
    db.add(result)
    db.commit()
    db.refresh(result)

    predictions = db.query(models.Prediction).filter(
        models.Prediction.race_id == race_id
    ).all()

    for pred in predictions:
        pred.points = calculate_points(pred, result)

    db.commit()
    db.close()

    return {"message": "Result saved and points calculated"}

@app.get("/standings")
def get_standings():
    db = SessionLocal()

    users = db.query(models.User).all()

    standings = []
    for user in users:
        total = sum(p.points for p in user.predictions)
        standings.append({
            "email": user.email,
            "points": total
        })

    db.close()

    return sorted(standings, key=lambda x: x["points"], reverse=True)

@app.get("/races/{year}")
def get_races(year: int):
    db = SessionLocal()
    races = db.query(models.Race)\
        .filter(models.Race.season == year)\
        .order_by(models.Race.round)\
        .all()
    db.close()
    return races

@app.post("/predict/{race_id}")
def create_prediction(
    race_id: int,
    prediction_data: dict,
    current_user: models.User = Depends(get_current_user)
):
    db = SessionLocal()

    existing = db.query(models.Prediction).filter(
        models.Prediction.user_id == current_user.id,
        models.Prediction.race_id == race_id
    ).first()

    if existing:
        db.close()
        raise HTTPException(status_code=400, detail="Prediction already exists")

    prediction = models.Prediction(
        user_id=current_user.id,
        race_id=race_id,
        **prediction_data
    )

    db.add(prediction)
    db.commit()
    db.close()

    return {"message": "Prediction saved"}

@app.get("/my-predictions")
def my_predictions(current_user: models.User = Depends(get_current_user)):
    db = SessionLocal()

    predictions = db.query(models.Prediction).filter(
        models.Prediction.user_id == current_user.id
    ).all()

    db.close()

    return predictions

@app.get("/drivers")
def get_drivers():
    db = SessionLocal()
    drivers = db.query(models.Driver).order_by(models.Driver.code).all()
    db.close()
    return drivers

@app.post("/admin/set-results/{race_id}")
def set_results(race_id: int, result_data: dict):
    db = SessionLocal()

    race = db.query(models.Race).filter(models.Race.id == race_id).first()
    if not race:
        db.close()
        raise HTTPException(status_code=404, detail="Race not found")

    race.qualy_p1 = result_data.get("qualy_p1")
    race.sprint_p1 = result_data.get("sprint_p1")
    race.sprint_p2 = result_data.get("sprint_p2")
    race.sprint_p3 = result_data.get("sprint_p3")
    race.race_p1 = result_data.get("race_p1")
    race.race_p2 = result_data.get("race_p2")
    race.race_p3 = result_data.get("race_p3")
    race.fastest_lap = result_data.get("fastest_lap")

    db.commit()
    db.close()

    return {"message": "Results saved successfully"}

@app.post("/admin/sync-drivers/{year}")
def sync_drivers(year: int):
    url = f"https://api.jolpi.ca/ergast/f1/{year}/drivers.json"
    response = requests.get(url)

    if response.status_code != 200:
        raise HTTPException(status_code=400, detail="Error fetching drivers")

    data = response.json()
    drivers = data["MRData"]["DriverTable"]["Drivers"]

    db = SessionLocal()

    for d in drivers:
        existing = db.query(models.Driver).filter(
            models.Driver.code == d["code"]
        ).first()

        if not existing:
            db.add(models.Driver(
                code=d["code"],
                name=f"{d['givenName']} {d['familyName']}"
            ))

    db.commit()
    db.close()

    return {"message": "Drivers synced successfully"}

@app.get("/predict/{race_id}")
def get_prediction_for_race(
    race_id: int,
    current_user: models.User = Depends(get_current_user)
):
    db = SessionLocal()

    prediction = db.query(models.Prediction).filter(
        models.Prediction.user_id == current_user.id,
        models.Prediction.race_id == race_id
    ).first()

    db.close()

    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")

    return prediction

@app.put("/predict/{race_id}")
def update_prediction(
    race_id: int,
    prediction_data: dict,
    current_user: models.User = Depends(get_current_user)
):
    db = SessionLocal()

    prediction = db.query(models.Prediction).filter(
        models.Prediction.user_id == current_user.id,
        models.Prediction.race_id == race_id
    ).first()

    if not prediction:
        db.close()
        raise HTTPException(status_code=404, detail="Prediction not found")

    for key, value in prediction_data.items():
        setattr(prediction, key, value)

    db.commit()
    db.close()

    return {"message": "Prediction updated successfully"}
