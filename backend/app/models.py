from sqlalchemy import Column, Integer, String, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    password = Column(String)

    predictions = relationship("Prediction", back_populates="user")


class Race(Base):
    __tablename__ = "races"

    id = Column(Integer, primary_key=True)
    season = Column(Integer)
    round = Column(Integer)
    name = Column(String)
    date = Column(String)
    has_sprint = Column(Boolean, default=False)

    predictions = relationship("Prediction", back_populates="race")
    result = relationship("Result", back_populates="race", uselist=False)


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"))
    race_id = Column(Integer, ForeignKey("races.id"))

    # Qualy
    qualy_p1 = Column(String)

    # Sprint
    sprint_p1 = Column(String)
    sprint_p2 = Column(String)
    sprint_p3 = Column(String)

    # Race
    race_p1 = Column(String)
    race_p2 = Column(String)
    race_p3 = Column(String)
    fastest_lap = Column(String)

    # Points
    points = Column(Integer, default=0)

    user = relationship("User", back_populates="predictions")
    race = relationship("Race", back_populates="predictions")


class Result(Base):
    __tablename__ = "results"

    id = Column(Integer, primary_key=True)
    race_id = Column(Integer, ForeignKey("races.id"), unique=True)

    # Qualy
    qualy_p1 = Column(String)

    # Sprint
    sprint_p1 = Column(String)
    sprint_p2 = Column(String)
    sprint_p3 = Column(String)

    # Race
    race_p1 = Column(String)
    race_p2 = Column(String)
    race_p3 = Column(String)
    fastest_lap = Column(String)

    # Bonus
    safety_car = Column(Boolean)
    driver_of_day = Column(String)
    had_dnf = Column(Boolean)

    race = relationship("Race", back_populates="result")
    
class Driver(Base):
    __tablename__ = "drivers"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True)
    name = Column(String)