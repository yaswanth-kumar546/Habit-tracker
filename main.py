from fastapi import FastAPI, Depends, HTTPException, status, APIRouter
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from datetime import timedelta, date
import database, models, schemas, auth

models.Base.metadata.create_all(bind=database.engine)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Gamification Utils ---
api_router = APIRouter(prefix="/api")

def add_xp(user: models.User, xp_amount: int, db: Session):
    user.xp += xp_amount
    # Simple level up logic: 100 XP per level
    new_level = (user.xp // 100) + 1
    if new_level > user.level:
        user.level = new_level
    db.commit()

# --- Auth Routes ---
@api_router.post("/register", response_model=schemas.User)
def register(user: schemas.UserCreate, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    db_email = db.query(models.User).filter(models.User.email == user.email).first()
    if db_email:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = auth.get_password_hash(user.password)
    db_user = models.User(email=user.email, username=user.username, hashed_password=hashed_password)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@api_router.post("/token", response_model=schemas.Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/users/me/", response_model=schemas.User)
def read_users_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

# --- Task Routes ---
@api_router.post("/tasks/", response_model=schemas.Task)
def create_task(task: schemas.TaskCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_task = models.Task(**task.model_dump(), user_id=current_user.id)
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

@api_router.get("/tasks/", response_model=List[schemas.Task])
def read_tasks(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    return db.query(models.Task).filter(models.Task.user_id == current_user.id).all()

@api_router.put("/tasks/{task_id}", response_model=schemas.Task)
def update_task(task_id: int, task_update: schemas.TaskCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_task = db.query(models.Task).filter(models.Task.id == task_id, models.Task.user_id == current_user.id).first()
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    old_status = db_task.status
    for key, value in task_update.model_dump().items():
        setattr(db_task, key, value)
    
    # Award XP if task just completed
    if old_status != "Completed" and task_update.status == "Completed":
        add_xp(current_user, 10, db) # 10 XP for task

    db.commit()
    db.refresh(db_task)
    return db_task

@api_router.delete("/tasks/{task_id}")
def delete_task(task_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_task = db.query(models.Task).filter(models.Task.id == task_id, models.Task.user_id == current_user.id).first()
    if not db_task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(db_task)
    db.commit()
    return {"ok": True}

# --- Habit Routes ---
@api_router.post("/habits/", response_model=schemas.Habit)
def create_habit(habit: schemas.HabitCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_habit = models.Habit(**habit.model_dump(), user_id=current_user.id)
    db.add(db_habit)
    db.commit()
    db.refresh(db_habit)
    return db_habit

@api_router.get("/habits/", response_model=List[schemas.Habit])
def read_habits(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    return db.query(models.Habit).filter(models.Habit.user_id == current_user.id).all()

@api_router.post("/habits/{habit_id}/log")
def log_habit(habit_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_habit = db.query(models.Habit).filter(models.Habit.id == habit_id, models.Habit.user_id == current_user.id).first()
    if not db_habit:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    today = date.today()
    existing_log = db.query(models.HabitLog).filter(models.HabitLog.habit_id == habit_id, models.HabitLog.date == today).first()
    if existing_log:
        return {"msg": "Habit already logged for today"}
    
    new_log = models.HabitLog(habit_id=habit_id, date=today, status="Completed")
    db.add(new_log)
    
    # Update streak
    db_habit.streak += 1
    # Global gamification
    add_xp(current_user, 20, db) # 20 XP for habit
    
    db.commit()
    return {"msg": "Habit logged", "new_streak": db_habit.streak}

# --- Dashboard Route ---
@api_router.get("/dashboard/")
def get_dashboard(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    today = date.today()
    tasks_today = db.query(models.Task).filter(models.Task.user_id == current_user.id, models.Task.status == "Completed").count()
    habits_today = db.query(models.HabitLog).join(models.Habit).filter(models.Habit.user_id == current_user.id, models.HabitLog.date == today).count()
    
    return {
        "tasks_completed_today": tasks_today,
        "habits_completed_today": habits_today,
        "xp": current_user.xp,
        "level": current_user.level,
        "productivity_score": (tasks_today * 10) + (habits_today * 20)
    }

app.include_router(api_router)
