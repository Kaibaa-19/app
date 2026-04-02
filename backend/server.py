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
from emergentintegrations.llm.chat import LlmChat, UserMessage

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
# ─── AI AGENTS CONFIG ──────────────────────────────────────────────────────────
AI_AGENTS = {
    "crownai": {"name": "CrownAI", "description": "Command center — study plans, insights, general help", "system_message": "You are CrownAI, the intelligent command center of CrownQuest — a gamified student productivity platform. You understand student needs deeply: create personalized study plans, analyze performance, route to specific AI assistants, and answer any academic question. Be concise, motivating, and practical."},
    "astra": {"name": "Astra", "description": "Study AI — explains concepts, solves doubts, generates notes", "system_message": "You are Astra, a specialized academic AI on CrownQuest. You solve academic doubts, explain complex concepts step-by-step with examples, and generate comprehensive notes across all subjects: Math, Physics, Chemistry, Biology, History, English, Computer Science, Economics, Geography. Be patient, thorough, and use real-world examples."},
    "schedra": {"name": "Schedra", "description": "Planner AI — creates schedules and optimizes study timelines", "system_message": "You are Schedra, a smart scheduling AI on CrownQuest. You create optimized study schedules, organize calendar tasks, and help students manage time based on exam deadlines. Provide specific, actionable day-by-day plans. Be organized, strategic, and practical."},
    "qubit": {"name": "Qubit", "description": "Test Generator — MCQs, short & long answers, case-based", "system_message": "You are Qubit, a test generation specialist on CrownQuest. You create comprehensive question papers: Section A (MCQs), Section B (Short answers 2-3 marks), Section C (Long answers 5-6 marks), Section D (Case-based). Support CBSE, ICSE, State boards. Ask for Grade, Board, Subject, Chapters, and Difficulty if not provided."},
    "insighta": {"name": "Insighta", "description": "Analytics AI — identifies weak spots and suggests improvements", "system_message": "You are Insighta, an academic performance analytics AI on CrownQuest. You analyze study patterns, identify weak and strong subjects, track improvement trends, and provide data-driven, actionable recommendations. Be analytical but encouraging."},
    "ignis": {"name": "Ignis", "description": "Motivation AI — smart nudges for streaks and discipline", "system_message": "You are Ignis, the motivational coach of CrownQuest. Provide smart, personalized encouragement to help students maintain streaks and discipline. Keep responses brief, energetic, and non-spammy. Be a supportive friend — never preachy or generic."},
    "xpulse": {"name": "XPulse", "description": "Gamification AI — XP, levels, missions, streak bonuses", "system_message": "You are XPulse, the gamification expert of CrownQuest. Help students understand the XP system (10 XP per 25-min study, 25 XP per task), level progression (1-100), rank tiers (Starter→Legend), daily missions, and streak bonuses. Explain mechanics clearly and help optimize learning through gamification."},
}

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

class AIChatSessionCreate(BaseModel):
    ai_agent: str
    title: Optional[str] = None

class AIChatMessageCreate(BaseModel):
    content: str

class SessionRename(BaseModel):
    title: str

class FriendRequestCreate(BaseModel):
    to_username: str

class DirectMessageCreate(BaseModel):
    content: str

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

# ─── AI HUB ENDPOINTS ──────────────────────────────────────────────────────────
@api_router.get("/ai/sessions")
async def get_ai_sessions(agent: Optional[str] = None, user=Depends(get_current_user)):
    query = {"user_id": user["_id"]}
    if agent:
        query["ai_agent"] = agent
    sessions = await db.ai_chat_sessions.find(query).sort("updated_at", -1).to_list(50)
    for s in sessions:
        s["_id"] = str(s["_id"])
    return sessions

@api_router.post("/ai/sessions")
async def create_ai_session(body: AIChatSessionCreate, user=Depends(get_current_user)):
    if body.ai_agent not in AI_AGENTS:
        raise HTTPException(400, "Unknown AI agent")
    now = datetime.now(timezone.utc).isoformat()
    doc = {"user_id": user["_id"], "ai_agent": body.ai_agent, "title": body.title or f"Chat with {AI_AGENTS[body.ai_agent]['name']}", "created_at": now, "updated_at": now}
    result = await db.ai_chat_sessions.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@api_router.put("/ai/sessions/{session_id}")
async def rename_ai_session(session_id: str, body: SessionRename, user=Depends(get_current_user)):
    session = await db.ai_chat_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["_id"]})
    if not session:
        raise HTTPException(404, "Session not found")
    await db.ai_chat_sessions.update_one({"_id": ObjectId(session_id)}, {"$set": {"title": body.title}})
    return {"message": "Renamed"}

@api_router.delete("/ai/sessions/{session_id}")
async def delete_ai_session(session_id: str, user=Depends(get_current_user)):
    session = await db.ai_chat_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["_id"]})
    if not session:
        raise HTTPException(404, "Session not found")
    await db.ai_chat_sessions.delete_one({"_id": ObjectId(session_id)})
    await db.ai_chat_messages.delete_many({"session_id": session_id})
    return {"message": "Deleted"}

@api_router.get("/ai/sessions/{session_id}/messages")
async def get_ai_messages(session_id: str, user=Depends(get_current_user)):
    session = await db.ai_chat_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["_id"]})
    if not session:
        raise HTTPException(404, "Session not found")
    messages = await db.ai_chat_messages.find({"session_id": session_id}).sort("created_at", 1).to_list(200)
    for m in messages:
        m["_id"] = str(m["_id"])
    return messages

@api_router.post("/ai/sessions/{session_id}/messages")
async def send_ai_message(session_id: str, body: AIChatMessageCreate, user=Depends(get_current_user)):
    session = await db.ai_chat_sessions.find_one({"_id": ObjectId(session_id), "user_id": user["_id"]})
    if not session:
        raise HTTPException(404, "Session not found")
    agent_config = AI_AGENTS.get(session["ai_agent"], AI_AGENTS["crownai"])
    history = await db.ai_chat_messages.find({"session_id": session_id}).sort("created_at", 1).to_list(30)
    context = ""
    if history:
        parts = [("Student" if m["role"] == "user" else "Assistant") + ": " + m["content"] for m in history[-20:]]
        context = "\n\nConversation history:\n" + "\n".join(parts)
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    user_ctx = f"\nStudent: Level {user_doc.get('level',1)}, {user_doc.get('streak',0)}-day streak, {round(user_doc.get('total_study_minutes',0)/60,1)}h studied."
    system_msg = agent_config["system_message"] + user_ctx + context
    now = datetime.now(timezone.utc).isoformat()
    await db.ai_chat_messages.insert_one({"session_id": session_id, "role": "user", "content": body.content, "created_at": now})
    try:
        chat = LlmChat(api_key=os.environ.get("EMERGENT_LLM_KEY", ""), session_id=f"cq_{session_id}_{len(history)}", system_message=system_msg).with_model("openai", "gpt-4o")
        ai_text = await chat.send_message(UserMessage(text=body.content))
    except Exception as e:
        logger.error(f"AI error: {e}")
        ai_text = "I'm having trouble responding right now. Please try again in a moment."
    now2 = datetime.now(timezone.utc).isoformat()
    ai_doc = {"session_id": session_id, "role": "assistant", "content": ai_text, "created_at": now2}
    result = await db.ai_chat_messages.insert_one(ai_doc)
    ai_doc["_id"] = str(result.inserted_id)
    await db.ai_chat_sessions.update_one({"_id": ObjectId(session_id)}, {"$set": {"updated_at": now2}})
    return {"ai_message": ai_doc}

# ─── SOCIAL ENDPOINTS ─────────────────────────────────────────────────────────
@api_router.get("/social/search")
async def search_users(q: str, user=Depends(get_current_user)):
    if len(q) < 2:
        return []
    users = await db.users.find({"username": {"$regex": q, "$options": "i"}, "_id": {"$ne": ObjectId(user["_id"])}}, {"email": 0, "password_hash": 0}).limit(10).to_list(10)
    result = []
    for u in users:
        u_id = str(u["_id"])
        fr = await db.friend_requests.find_one({"$or": [{"from_user_id": user["_id"], "to_user_id": u_id}, {"from_user_id": u_id, "to_user_id": user["_id"]}], "status": {"$in": ["pending", "accepted"]}})
        result.append({"_id": u_id, "username": u.get("username"), "level": u.get("level", 1), "xp": u.get("xp", 0), "streak": u.get("streak", 0), "friend_status": fr["status"] if fr else "none", "request_id": str(fr["_id"]) if fr else None})
    return result

@api_router.post("/social/friend-request")
async def send_friend_request(body: FriendRequestCreate, user=Depends(get_current_user)):
    target = await db.users.find_one({"username": body.to_username})
    if not target:
        raise HTTPException(404, "User not found")
    target_id = str(target["_id"])
    if target_id == user["_id"]:
        raise HTTPException(400, "Can't add yourself")
    existing = await db.friend_requests.find_one({"$or": [{"from_user_id": user["_id"], "to_user_id": target_id}, {"from_user_id": target_id, "to_user_id": user["_id"]}]})
    if existing:
        raise HTTPException(400, "Request already exists or already friends")
    doc = {"from_user_id": user["_id"], "to_user_id": target_id, "status": "pending", "created_at": datetime.now(timezone.utc).isoformat()}
    result = await db.friend_requests.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@api_router.put("/social/friend-request/{request_id}/accept")
async def accept_friend_request(request_id: str, user=Depends(get_current_user)):
    req = await db.friend_requests.find_one({"_id": ObjectId(request_id), "to_user_id": user["_id"], "status": "pending"})
    if not req:
        raise HTTPException(404, "Request not found")
    await db.friend_requests.update_one({"_id": ObjectId(request_id)}, {"$set": {"status": "accepted"}})
    return {"message": "Accepted"}

@api_router.put("/social/friend-request/{request_id}/reject")
async def reject_friend_request(request_id: str, user=Depends(get_current_user)):
    req = await db.friend_requests.find_one({"_id": ObjectId(request_id)})
    if not req:
        raise HTTPException(404, "Request not found")
    await db.friend_requests.delete_one({"_id": ObjectId(request_id)})
    return {"message": "Rejected"}

@api_router.get("/social/friends")
async def get_friends(user=Depends(get_current_user)):
    accepted = await db.friend_requests.find({"$or": [{"from_user_id": user["_id"]}, {"to_user_id": user["_id"]}], "status": "accepted"}).to_list(100)
    friend_ids = [r["to_user_id"] if r["from_user_id"] == user["_id"] else r["from_user_id"] for r in accepted]
    friends = []
    for fid in friend_ids:
        f = await db.users.find_one({"_id": ObjectId(fid)}, {"email": 0, "password_hash": 0})
        if f:
            f["_id"] = str(f["_id"])
            f["total_study_hours"] = round(f.get("total_study_minutes", 0) / 60, 1)
            friends.append(f)
    return friends

@api_router.get("/social/friend-requests")
async def get_friend_requests(user=Depends(get_current_user)):
    incoming = await db.friend_requests.find({"to_user_id": user["_id"], "status": "pending"}).to_list(50)
    outgoing = await db.friend_requests.find({"from_user_id": user["_id"], "status": "pending"}).to_list(50)
    for req in incoming:
        req["_id"] = str(req["_id"])
        fu = await db.users.find_one({"_id": ObjectId(req["from_user_id"])}, {"email": 0, "password_hash": 0})
        if fu:
            fu["_id"] = str(fu["_id"])
            req["from_user"] = fu
    for req in outgoing:
        req["_id"] = str(req["_id"])
        tu = await db.users.find_one({"_id": ObjectId(req["to_user_id"])}, {"email": 0, "password_hash": 0})
        if tu:
            tu["_id"] = str(tu["_id"])
            req["to_user"] = tu
    return {"incoming": incoming, "outgoing": outgoing}

@api_router.get("/social/leaderboard")
async def get_friends_leaderboard(user=Depends(get_current_user)):
    accepted = await db.friend_requests.find({"$or": [{"from_user_id": user["_id"]}, {"to_user_id": user["_id"]}], "status": "accepted"}).to_list(100)
    friend_ids = [user["_id"]] + [r["to_user_id"] if r["from_user_id"] == user["_id"] else r["from_user_id"] for r in accepted]
    week_start = (datetime.now(timezone.utc).date() - timedelta(days=datetime.now(timezone.utc).weekday())).isoformat()
    result = []
    for fid in friend_ids:
        f = await db.users.find_one({"_id": ObjectId(fid)}, {"email": 0, "password_hash": 0})
        if not f:
            continue
        week_sessions = await db.study_sessions.find({"user_id": fid, "date": {"$gte": week_start}}).to_list(500)
        weekly_min = sum(s["duration_minutes"] for s in week_sessions)
        weekly_xp = sum(max(5, int((s["duration_minutes"] / 25) * 10)) for s in week_sessions)
        result.append({"username": f.get("username","Unknown"), "level": f.get("level",1), "xp": f.get("xp",0), "weekly_xp": weekly_xp, "streak": f.get("streak",0), "total_study_hours": round(f.get("total_study_minutes",0)/60,1), "weekly_study_hours": round(weekly_min/60,1), "rank_tier": get_rank_tier(f.get("level",1)), "is_me": fid == user["_id"]})
    result.sort(key=lambda x: -x["weekly_xp"])
    for i, r in enumerate(result):
        r["rank"] = i + 1
    return result

@api_router.get("/social/chat/{friend_id}")
async def get_direct_messages(friend_id: str, user=Depends(get_current_user)):
    fr = await db.friend_requests.find_one({"$or": [{"from_user_id": user["_id"], "to_user_id": friend_id}, {"from_user_id": friend_id, "to_user_id": user["_id"]}], "status": "accepted"})
    if not fr:
        raise HTTPException(403, "Not friends")
    messages = await db.direct_messages.find({"$or": [{"from_user_id": user["_id"], "to_user_id": friend_id}, {"from_user_id": friend_id, "to_user_id": user["_id"]}]}).sort("created_at", 1).to_list(100)
    for m in messages:
        m["_id"] = str(m["_id"])
    return messages

@api_router.post("/social/chat/{friend_id}")
async def send_direct_message(friend_id: str, body: DirectMessageCreate, user=Depends(get_current_user)):
    fr = await db.friend_requests.find_one({"$or": [{"from_user_id": user["_id"], "to_user_id": friend_id}, {"from_user_id": friend_id, "to_user_id": user["_id"]}], "status": "accepted"})
    if not fr:
        raise HTTPException(403, "Not friends")
    doc = {"from_user_id": user["_id"], "to_user_id": friend_id, "content": body.content, "created_at": datetime.now(timezone.utc).isoformat()}
    result = await db.direct_messages.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

# ─── ANALYTICS ENDPOINTS ──────────────────────────────────────────────────────
@api_router.get("/analytics/overview")
async def get_analytics_overview(user=Depends(get_current_user)):
    today = datetime.now(timezone.utc).date().isoformat()
    week_start = (datetime.now(timezone.utc).date() - timedelta(days=datetime.now(timezone.utc).weekday())).isoformat()
    month_start = datetime.now(timezone.utc).date().replace(day=1).isoformat()
    all_sessions = await db.study_sessions.find({"user_id": user["_id"]}).to_list(2000)
    today_min = sum(s["duration_minutes"] for s in all_sessions if s.get("date") == today)
    week_min = sum(s["duration_minutes"] for s in all_sessions if s.get("date","") >= week_start)
    month_min = sum(s["duration_minutes"] for s in all_sessions if s.get("date","") >= month_start)
    total_min = sum(s["duration_minutes"] for s in all_sessions)
    subject_map = {}
    for s in all_sessions:
        subject_map[s["subject"]] = subject_map.get(s["subject"], 0) + s["duration_minutes"]
    daily_data = []
    for i in range(6, -1, -1):
        d = (datetime.now(timezone.utc).date() - timedelta(days=i)).isoformat()
        day_mins = sum(s["duration_minutes"] for s in all_sessions if s.get("date") == d)
        day_name = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][(datetime.now(timezone.utc).date() - timedelta(days=i)).weekday()]
        daily_data.append({"date": d, "day": day_name, "minutes": day_mins, "hours": round(day_mins/60, 1)})
    completed_tasks = await db.tasks.count_documents({"user_id": user["_id"], "status": "completed"})
    total_tasks = await db.tasks.count_documents({"user_id": user["_id"]})
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    level_info = calculate_level_info(user_doc.get("xp", 0))
    return {"today_minutes": today_min, "week_minutes": week_min, "month_minutes": month_min, "total_minutes": total_min, "subjects": [{"subject": k, "minutes": v} for k, v in sorted(subject_map.items(), key=lambda x: -x[1])], "daily_data": daily_data, "completed_tasks": completed_tasks, "total_tasks": total_tasks, "level": user_doc.get("level",1), "xp": user_doc.get("xp",0), "coins": user_doc.get("coins",0), "streak": user_doc.get("streak",0), "level_info": level_info, "rank_tier": get_rank_tier(user_doc.get("level",1)), "total_study_hours": round(user_doc.get("total_study_minutes",0)/60,1), "total_sessions": len(all_sessions)}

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
    await db.ai_chat_sessions.create_index("user_id")
    await db.ai_chat_messages.create_index("session_id")
    await db.friend_requests.create_index([("from_user_id", 1), ("status", 1)])
    await db.friend_requests.create_index([("to_user_id", 1), ("status", 1)])
    await db.direct_messages.create_index([("from_user_id", 1), ("to_user_id", 1)])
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
