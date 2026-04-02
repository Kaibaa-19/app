from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, BeforeValidator
from typing import Optional, List, Annotated, Any
from bson import ObjectId
import os
import bcrypt
import jwt
import secrets
from datetime import datetime, timezone, timedelta
import logging

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

# ─── MongoDB Setup ────────────────────────────────────────────────────────────
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="CrownQuest API")
api_router = APIRouter(prefix="/api")

# ─── CORS ────────────────────────────────────────────────────────────────────
frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── PyObjectId Helper ────────────────────────────────────────────────────────
def validate_object_id(v: Any) -> str:
    if isinstance(v, ObjectId):
        return str(v)
    if isinstance(v, str) and ObjectId.is_valid(v):
        return v
    raise ValueError("Invalid ObjectId")

PyObjectId = Annotated[str, BeforeValidator(validate_object_id)]

# ─── Auth Helpers ─────────────────────────────────────────────────────────────
JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=24), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request):
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ─── Gamification Helpers ──────────────────────────────────────────────────────
def calculate_level_info(total_xp: int) -> dict:
    level = 1
    cumulative = 0
    for n in range(1, 101):
        xp_to_advance = 100 * n
        if total_xp >= cumulative + xp_to_advance:
            cumulative += xp_to_advance
            level = n + 1
        else:
            return {"level": min(level, 100), "xp_in_level": total_xp - cumulative, "xp_for_next_level": xp_to_advance}
    return {"level": 100, "xp_in_level": 0, "xp_for_next_level": 0}

def get_rank_tier(level: int) -> str:
    tiers = [(10, "Starter"), (20, "Learner"), (30, "Thinker"), (40, "Focused"),
             (50, "Achiever"), (60, "Strategist"), (70, "Scholar"), (80, "Expert"),
             (90, "Elite"), (101, "Legend")]
    for threshold, name in tiers:
        if level <= threshold:
            return name
    return "Legend"

async def add_xp_to_user(user_id: str, xp_amount: int, coins_amount: int = 0):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        return
    new_xp = user.get("xp", 0) + xp_amount
    new_coins = user.get("coins", 0) + coins_amount
    level_info = calculate_level_info(new_xp)
    old_level = calculate_level_info(user.get("xp", 0))["level"]
    new_level = level_info["level"]
    badges = user.get("badges", [])
    if new_level >= 10 and "First Decade" not in badges:
        badges.append("First Decade")
    if new_level >= 25 and "Quarter Century" not in badges:
        badges.append("Quarter Century")
    if new_level >= 50 and "Half Century" not in badges:
        badges.append("Half Century")
    if new_level >= 75 and "Elite Scholar" not in badges:
        badges.append("Elite Scholar")
    if new_level >= 100 and "Legend" not in badges:
        badges.append("Legend")
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"xp": new_xp, "coins": new_coins, "level": new_level, "badges": badges}}
    )
    return {"xp_gained": xp_amount, "new_xp": new_xp, "new_level": new_level, "leveled_up": new_level > old_level}

async def update_streak(user_id: str):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        return
    today = datetime.now(timezone.utc).date().isoformat()
    last_date = user.get("last_study_date")
    streak = user.get("streak", 0)
    if last_date == today:
        return streak
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    if last_date == yesterday:
        streak += 1
    else:
        streak = 1
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"streak": streak, "last_study_date": today}}
    )
    return streak

# ─── Pydantic Models ──────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    email: str
    password: str
    username: str

class LoginRequest(BaseModel):
    email: str
    password: str

class ProfileUpdate(BaseModel):
    username: Optional[str] = None
    profile_pic: Optional[str] = None

class TaskCreate(BaseModel):
    title: str
    subject: str
    date: str  # YYYY-MM-DD
    status: str = "not_started"
    notes: Optional[str] = ""

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    subject: Optional[str] = None
    date: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class SessionCreate(BaseModel):
    subject: str
    duration_minutes: int
    session_type: str = "regular"  # regular or pomodoro

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

# ─── AUTH ENDPOINTS ────────────────────────────────────────────────────────────
@api_router.post("/auth/register")
async def register(body: RegisterRequest, response: Response):
    email = body.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    username_taken = await db.users.find_one({"username": body.username})
    if username_taken:
        raise HTTPException(status_code=400, detail="Username already taken")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    now = datetime.now(timezone.utc).isoformat()
    user_doc = {
        "email": email,
        "username": body.username,
        "password_hash": hash_password(body.password),
        "profile_pic": None,
        "xp": 0,
        "level": 1,
        "coins": 0,
        "streak": 0,
        "last_study_date": None,
        "total_study_minutes": 0,
        "badges": [],
        "role": "user",
        "created_at": now,
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    response.set_cookie("access_token", access_token, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
    response.set_cookie("refresh_token", refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return {"id": user_id, "email": email, "username": body.username, "xp": 0, "level": 1, "coins": 0, "streak": 0, "badges": [], "role": "user"}

@api_router.post("/auth/login")
async def login(body: LoginRequest, response: Response, request: Request):
    email = body.email.lower().strip()
    ip = request.client.host if request.client else "unknown"
    key = f"{ip}:{email}"
    attempt_doc = await db.login_attempts.find_one({"key": key})
    if attempt_doc and attempt_doc.get("count", 0) >= 5:
        locked_until = attempt_doc.get("locked_until")
        if locked_until and datetime.fromisoformat(locked_until) > datetime.now(timezone.utc):
            raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        count = (attempt_doc.get("count", 0) + 1) if attempt_doc else 1
        locked_until = None
        if count >= 5:
            locked_until = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        await db.login_attempts.update_one({"key": key}, {"$set": {"key": key, "count": count, "locked_until": locked_until}}, upsert=True)
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await db.login_attempts.delete_one({"key": key})
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    response.set_cookie("access_token", access_token, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
    response.set_cookie("refresh_token", refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    user["_id"] = user_id
    user.pop("password_hash", None)
    return user

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    return {"message": "Logged out"}

@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user

@api_router.post("/auth/refresh")
async def refresh_token_endpoint(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token")
        access_token = create_access_token(payload["sub"], "")
        response.set_cookie("access_token", access_token, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
        return {"message": "Token refreshed"}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

@api_router.post("/auth/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if user:
        token = secrets.token_urlsafe(32)
        expires = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        await db.password_reset_tokens.insert_one({"token": token, "email": email, "expires_at": expires, "used": False})
        logger.info(f"[PASSWORD RESET] Token for {email}: {token}")
    return {"message": "If this email exists, a reset link has been sent."}

@api_router.post("/auth/reset-password")
async def reset_password(body: ResetPasswordRequest):
    doc = await db.password_reset_tokens.find_one({"token": body.token, "used": False})
    if not doc:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    expires = datetime.fromisoformat(doc["expires_at"])
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")
    new_hash = hash_password(body.new_password)
    await db.users.update_one({"email": doc["email"]}, {"$set": {"password_hash": new_hash}})
    await db.password_reset_tokens.update_one({"token": body.token}, {"$set": {"used": True}})
    return {"message": "Password reset successful"}

# ─── USER / PROFILE ENDPOINTS ─────────────────────────────────────────────────
@api_router.get("/users/profile")
async def get_profile(user=Depends(get_current_user)):
    level_info = calculate_level_info(user.get("xp", 0))
    return {
        **user,
        "rank_tier": get_rank_tier(user.get("level", 1)),
        "xp_in_level": level_info["xp_in_level"],
        "xp_for_next_level": level_info["xp_for_next_level"],
        "total_study_hours": round(user.get("total_study_minutes", 0) / 60, 1),
    }

@api_router.put("/users/profile")
async def update_profile(body: ProfileUpdate, user=Depends(get_current_user)):
    updates = {}
    if body.username:
        taken = await db.users.find_one({"username": body.username, "_id": {"$ne": ObjectId(user["_id"])}})
        if taken:
            raise HTTPException(status_code=400, detail="Username already taken")
        updates["username"] = body.username
    if body.profile_pic is not None:
        updates["profile_pic"] = body.profile_pic
    if updates:
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": updates})
    updated = await db.users.find_one({"_id": ObjectId(user["_id"])})
    updated["_id"] = str(updated["_id"])
    updated.pop("password_hash", None)
    return updated

# ─── STUDY PLANNER ENDPOINTS ─────────────────────────────────────────────────
@api_router.get("/planner/tasks")
async def get_tasks(date: Optional[str] = None, month: Optional[str] = None, user=Depends(get_current_user)):
    query = {"user_id": user["_id"]}
    if date:
        query["date"] = date
    elif month:
        query["date"] = {"$regex": f"^{month}"}
    tasks = await db.tasks.find(query).sort("date", 1).to_list(500)
    for t in tasks:
        t["_id"] = str(t["_id"])
    return tasks

@api_router.post("/planner/tasks")
async def create_task(body: TaskCreate, user=Depends(get_current_user)):
    doc = {**body.model_dump(), "user_id": user["_id"], "created_at": datetime.now(timezone.utc).isoformat()}
    result = await db.tasks.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@api_router.put("/planner/tasks/{task_id}")
async def update_task(task_id: str, body: TaskUpdate, user=Depends(get_current_user)):
    task = await db.tasks.find_one({"_id": ObjectId(task_id), "user_id": user["_id"]})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    was_completed = task.get("status") == "completed"
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        await db.tasks.update_one({"_id": ObjectId(task_id)}, {"$set": updates})
    now_completed = updates.get("status") == "completed"
    xp_gained = 0
    if not was_completed and now_completed:
        result = await add_xp_to_user(user["_id"], 25, 10)
        xp_gained = 25
        # Update daily mission progress
        today = datetime.now(timezone.utc).date().isoformat()
        await db.missions.update_one(
            {"user_id": user["_id"], "date": today, "mission_key": "complete_tasks"},
            {"$inc": {"current": 1}}
        )
    updated = await db.tasks.find_one({"_id": ObjectId(task_id)})
    updated["_id"] = str(updated["_id"])
    return {"task": updated, "xp_gained": xp_gained}

@api_router.delete("/planner/tasks/{task_id}")
async def delete_task(task_id: str, user=Depends(get_current_user)):
    task = await db.tasks.find_one({"_id": ObjectId(task_id), "user_id": user["_id"]})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    await db.tasks.delete_one({"_id": ObjectId(task_id)})
    return {"message": "Deleted"}

# ─── STUDY TIMER ENDPOINTS ────────────────────────────────────────────────────
@api_router.post("/timer/sessions")
async def create_session(body: SessionCreate, user=Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": user["_id"],
        "subject": body.subject,
        "duration_minutes": body.duration_minutes,
        "session_type": body.session_type,
        "date": now.date().isoformat(),
        "created_at": now.isoformat(),
    }
    result = await db.study_sessions.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    # Add XP: 10 XP per 25 min (proportional)
    xp_earned = max(5, int((body.duration_minutes / 25) * 10))
    coins_earned = max(2, int(body.duration_minutes / 10))
    xp_result = await add_xp_to_user(user["_id"], xp_earned, coins_earned)
    # Update total study time
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$inc": {"total_study_minutes": body.duration_minutes}})
    # Update streak
    new_streak = await update_streak(user["_id"])
    # Update daily mission progress
    today = now.date().isoformat()
    await db.missions.update_one(
        {"user_id": user["_id"], "date": today, "mission_key": "study_minutes"},
        {"$inc": {"current": body.duration_minutes}}
    )
    if body.session_type == "pomodoro":
        await db.missions.update_one(
            {"user_id": user["_id"], "date": today, "mission_key": "pomodoro_sessions"},
            {"$inc": {"current": 1}}
        )
    return {"session": doc, "xp_earned": xp_earned, "coins_earned": coins_earned, "new_streak": new_streak, **(xp_result or {})}

@api_router.get("/timer/sessions")
async def get_sessions(limit: int = 20, user=Depends(get_current_user)):
    sessions = await db.study_sessions.find({"user_id": user["_id"]}).sort("created_at", -1).to_list(limit)
    for s in sessions:
        s["_id"] = str(s["_id"])
    return sessions

@api_router.get("/timer/stats")
async def get_timer_stats(user=Depends(get_current_user)):
    from datetime import date as dt_date
    today = datetime.now(timezone.utc).date().isoformat()
    week_start = (datetime.now(timezone.utc).date() - timedelta(days=datetime.now(timezone.utc).weekday())).isoformat()
    month_start = datetime.now(timezone.utc).date().replace(day=1).isoformat()
    today_sessions = await db.study_sessions.find({"user_id": user["_id"], "date": today}).to_list(100)
    week_sessions = await db.study_sessions.find({"user_id": user["_id"], "date": {"$gte": week_start}}).to_list(500)
    month_sessions = await db.study_sessions.find({"user_id": user["_id"], "date": {"$gte": month_start}}).to_list(500)
    today_minutes = sum(s["duration_minutes"] for s in today_sessions)
    week_minutes = sum(s["duration_minutes"] for s in week_sessions)
    month_minutes = sum(s["duration_minutes"] for s in month_sessions)
    # Subject breakdown
    subject_map = {}
    for s in week_sessions:
        sub = s["subject"]
        subject_map[sub] = subject_map.get(sub, 0) + s["duration_minutes"]
    subjects = [{"subject": k, "minutes": v} for k, v in sorted(subject_map.items(), key=lambda x: -x[1])]
    return {"today_minutes": today_minutes, "week_minutes": week_minutes, "month_minutes": month_minutes, "subjects": subjects}

# ─── GAMIFICATION ENDPOINTS ──────────────────────────────────────────────────
@api_router.get("/gamification/stats")
async def get_gamification_stats(user=Depends(get_current_user)):
    level_info = calculate_level_info(user.get("xp", 0))
    return {
        "xp": user.get("xp", 0),
        "level": user.get("level", 1),
        "coins": user.get("coins", 0),
        "streak": user.get("streak", 0),
        "badges": user.get("badges", []),
        "total_study_hours": round(user.get("total_study_minutes", 0) / 60, 1),
        "rank_tier": get_rank_tier(user.get("level", 1)),
        "xp_in_level": level_info["xp_in_level"],
        "xp_for_next_level": level_info["xp_for_next_level"],
    }

async def ensure_daily_missions(user_id: str):
    today = datetime.now(timezone.utc).date().isoformat()
    existing = await db.missions.find({"user_id": user_id, "date": today, "type": "daily"}).to_list(10)
    if len(existing) >= 3:
        return
    default_missions = [
        {"mission_key": "study_minutes", "title": "Study for 60 minutes", "description": "Complete 60 minutes of study today", "target": 60, "reward_xp": 50, "reward_coins": 20},
        {"mission_key": "pomodoro_sessions", "title": "Complete a Pomodoro session", "description": "Finish one 25-min Pomodoro session", "target": 1, "reward_xp": 30, "reward_coins": 15},
        {"mission_key": "complete_tasks", "title": "Complete 2 tasks", "description": "Mark 2 planner tasks as done", "target": 2, "reward_xp": 40, "reward_coins": 20},
    ]
    existing_keys = {m["mission_key"] for m in existing}
    for m in default_missions:
        if m["mission_key"] not in existing_keys:
            await db.missions.insert_one({
                **m,
                "user_id": user_id,
                "type": "daily",
                "date": today,
                "current": 0,
                "completed": False,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

@api_router.get("/gamification/missions")
async def get_missions(user=Depends(get_current_user)):
    await ensure_daily_missions(user["_id"])
    today = datetime.now(timezone.utc).date().isoformat()
    missions = await db.missions.find({"user_id": user["_id"], "date": today}).to_list(20)
    result = []
    for m in missions:
        m["_id"] = str(m["_id"])
        # Auto-complete if target reached
        if not m.get("completed") and m.get("current", 0) >= m.get("target", 1):
            m["completed"] = True
            await db.missions.update_one({"_id": ObjectId(m["_id"])}, {"$set": {"completed": True}})
            await add_xp_to_user(user["_id"], m.get("reward_xp", 0), m.get("reward_coins", 0))
        result.append(m)
    return result

@api_router.post("/gamification/missions/{mission_id}/claim")
async def claim_mission(mission_id: str, user=Depends(get_current_user)):
    mission = await db.missions.find_one({"_id": ObjectId(mission_id), "user_id": user["_id"]})
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found")
    if mission.get("completed"):
        raise HTTPException(status_code=400, detail="Already claimed")
    if mission.get("current", 0) < mission.get("target", 1):
        raise HTTPException(status_code=400, detail="Mission not yet complete")
    await db.missions.update_one({"_id": ObjectId(mission_id)}, {"$set": {"completed": True}})
    xp_result = await add_xp_to_user(user["_id"], mission["reward_xp"], mission["reward_coins"])
    return {"message": "Mission claimed!", **xp_result}

@api_router.get("/gamification/leaderboard")
async def get_leaderboard(user=Depends(get_current_user)):
    top_users = await db.users.find({}, {"email": 0, "password_hash": 0}).sort("xp", -1).to_list(20)
    result = []
    for i, u in enumerate(top_users):
        u["_id"] = str(u["_id"])
        result.append({
            "rank": i + 1,
            "username": u.get("username", "Anonymous"),
            "level": u.get("level", 1),
            "xp": u.get("xp", 0),
            "streak": u.get("streak", 0),
            "rank_tier": get_rank_tier(u.get("level", 1)),
            "is_me": u["_id"] == user["_id"],
        })
    return result

# ─── ROOT ─────────────────────────────────────────────────────────────────────
@api_router.get("/")
async def root():
    return {"message": "CrownQuest API v1.0"}

app.include_router(api_router)

# ─── STARTUP ─────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.tasks.create_index("user_id")
    await db.study_sessions.create_index("user_id")
    await db.missions.create_index([("user_id", 1), ("date", 1)])
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@crownquest.app")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "username": "admin",
            "password_hash": hash_password(admin_password),
            "profile_pic": None,
            "xp": 9999,
            "level": 15,
            "coins": 9999,
            "streak": 7,
            "last_study_date": None,
            "total_study_minutes": 1200,
            "badges": ["First Decade"],
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info(f"Admin seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

@app.on_event("shutdown")
async def shutdown():
    client.close()
