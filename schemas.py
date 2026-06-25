from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import date

# Task Schemas
class TaskBase(BaseModel):
    title: str
    description: Optional[str] = ""
    priority: Optional[str] = "Medium"
    status: Optional[str] = "Pending"
    due_date: Optional[date] = None
    category: Optional[str] = "General"
    recurring_type: Optional[str] = "None"

class TaskCreate(TaskBase):
    pass

class Task(TaskBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True

# Habit Schemas
class HabitBase(BaseModel):
    title: str
    category: Optional[str] = "General"

class HabitCreate(HabitBase):
    pass

class HabitLogBase(BaseModel):
    date: date
    status: str

class HabitLogCreate(HabitLogBase):
    pass

class HabitLog(HabitLogBase):
    id: int
    habit_id: int

    class Config:
        from_attributes = True

class Habit(HabitBase):
    id: int
    user_id: int
    streak: int
    logs: List[HabitLog] = []

    class Config:
        from_attributes = True

# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    username: str

class UserCreate(UserBase):
    password: str

class User(UserBase):
    id: int
    xp: int
    level: int
    current_streak: int
    best_streak: int
    tasks: List[Task] = []
    habits: List[Habit] = []

    class Config:
        from_attributes = True

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
