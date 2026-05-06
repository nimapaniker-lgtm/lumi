from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# ----------------------------- Logging ---------------------------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("lumiqo")

# ----------------------------- DB --------------------------------------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# ----------------------------- App -------------------------------------------
app = FastAPI(title="Lumiqo API")
api = APIRouter(prefix="/api")
bearer_scheme = HTTPBearer(auto_error=False)

JWT_ALGORITHM = "HS256"
JWT_EXP_DAYS = 30  # mobile-friendly long session

# ----------------------------- Helpers ---------------------------------------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.replace(tzinfo=timezone.utc).isoformat() if dt.tzinfo is None else dt.isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": now_utc() + timedelta(days=JWT_EXP_DAYS),
        "type": "access",
    }
    return pyjwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGORITHM)


async def _user_from_token(token: str) -> dict:
    try:
        payload = pyjwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGORITHM])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer_scheme)) -> dict:
    if not creds or not creds.credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return await _user_from_token(creds.credentials)


def require_roles(*allowed: str):
    async def _dep(user: dict = Depends(get_current_user)):
        if user["role"] not in allowed:
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return _dep


def serialize(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = iso(v)
    return doc


# ----------------------------- Models ----------------------------------------
RoleType = Literal["super_admin", "centre_admin", "customer"]


class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: Optional[RoleType] = "customer"


class CreateCentreAdminIn(BaseModel):
    email: EmailStr
    password: str
    name: str
    centre_id: str


class StudentIn(BaseModel):
    name: str
    contact: str = ""
    parent_email: Optional[str] = ""
    class_level: str = ""
    subject: str = ""
    batch_id: str = ""
    fee_amount: float = 0


class AttendanceIn(BaseModel):
    student_id: str
    date: str  # YYYY-MM-DD
    present: bool


class FeesIn(BaseModel):
    student_id: str
    month: str  # YYYY-MM
    paid: bool
    amount: Optional[float] = 0


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class FacultyItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    degree: str = ""
    photo: str = ""  # base64 or url


class BatchSlot(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    label: str  # e.g. "Mon-Fri 4:00 PM"
    seats: int = 20


class CentreIn(BaseModel):
    name: str
    tagline: str = ""
    location: str
    phone: str = ""
    email: str = ""
    fee: str = ""
    timing: str = ""
    about: str = ""
    banner: str = ""  # base64 or URL
    logo: str = ""    # base64 or URL
    classes: List[str] = []      # e.g. ["1st Std", "10th Std"]
    subjects: List[str] = []     # e.g. ["Math", "Physics"]
    faculty: List[FacultyItem] = []
    batches: List[BatchSlot] = []


class BookingIn(BaseModel):
    centre_id: str
    student_name: str
    contact: str
    parent_email: Optional[str] = ""
    subject: str
    class_level: str
    batch_id: Optional[str] = ""
    date: str  # ISO date string


class ReviewIn(BaseModel):
    centre_id: str
    rating: int = Field(ge=1, le=5)
    comment: str = ""
    photos: List[str] = []  # base64


class LocationIn(BaseModel):
    name: str


class SubjectIn(BaseModel):
    name: str


class RecommendIn(BaseModel):
    class_level: Optional[str] = ""
    subjects: List[str] = []
    location: Optional[str] = ""


# ----------------------------- AUTH ------------------------------------------
@api.post("/auth/register")
async def register(payload: RegisterIn):
    email = payload.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    role = payload.role or "customer"
    # Only customers can self-register. Super admin is seeded; centre_admin is created by super admin.
    if role != "customer":
        raise HTTPException(status_code=403, detail="Only customer accounts can self-register. Centre admin accounts are created by Super Admin.")
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": email,
        "name": payload.name.strip(),
        "role": role,
        "password_hash": hash_password(payload.password),
        "created_at": now_utc(),
        "centre_id": None,  # for centre_admin -> linked centre
    }
    await db.users.insert_one(user)
    token = create_access_token(user_id, email, role)
    user_clean = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    user_clean["created_at"] = iso(user_clean["created_at"])
    return {"access_token": token, "user": user_clean}


@api.post("/auth/login")
async def login(payload: LoginIn):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], email, user["role"])
    user_clean = serialize(dict(user))
    return {"access_token": token, "user": user_clean}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api.post("/auth/logout")
async def logout(user: dict = Depends(get_current_user)):
    return {"ok": True}


# ----------------------------- CENTRES ---------------------------------------
@api.get("/centres")
async def list_centres(class_level: Optional[str] = None, location: Optional[str] = None, q: Optional[str] = None):
    query: dict = {"status": {"$ne": "suspended"}}
    if class_level:
        query["classes"] = class_level
    if location:
        query["location"] = {"$regex": location, "$options": "i"}
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"tagline": {"$regex": q, "$options": "i"}},
            {"subjects": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.centres.find(query, {"_id": 0}).to_list(500)
    for d in docs:
        d["rating"] = d.get("rating", 4.5)
    return docs


@api.get("/centres/{centre_id}")
async def get_centre(centre_id: str):
    c = await db.centres.find_one({"id": centre_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Centre not found")
    # attach reviews
    reviews = await db.reviews.find({"centre_id": centre_id}, {"_id": 0}).sort("created_at", -1).to_list(50)
    for r in reviews:
        if isinstance(r.get("created_at"), datetime):
            r["created_at"] = iso(r["created_at"])
    c["reviews"] = reviews
    return c


@api.post("/centres")
async def create_centre(payload: CentreIn, user: dict = Depends(require_roles("super_admin", "centre_admin"))):
    # one-centre-per-centre_admin enforcement
    if user["role"] == "centre_admin":
        existing = await db.centres.find_one({"owner_id": user["id"]})
        if existing:
            raise HTTPException(status_code=400, detail="You already own a centre. Edit your existing centre instead.")
    centre_id = str(uuid.uuid4())
    doc = payload.model_dump()
    doc.update({
        "id": centre_id,
        "owner_id": user["id"] if user["role"] == "centre_admin" else None,
        "status": "active",
        "rating": 4.7,
        "review_count": 0,
        "created_at": now_utc(),
    })
    await db.centres.insert_one(doc)
    if user["role"] == "centre_admin":
        await db.users.update_one({"id": user["id"]}, {"$set": {"centre_id": centre_id}})
    return serialize(doc)


@api.put("/centres/{centre_id}")
async def update_centre(centre_id: str, payload: CentreIn, user: dict = Depends(require_roles("super_admin", "centre_admin"))):
    c = await db.centres.find_one({"id": centre_id})
    if not c:
        raise HTTPException(status_code=404, detail="Centre not found")
    if user["role"] == "centre_admin" and c.get("owner_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Not your centre")
    update_doc = payload.model_dump()
    update_doc["updated_at"] = now_utc()
    await db.centres.update_one({"id": centre_id}, {"$set": update_doc})
    fresh = await db.centres.find_one({"id": centre_id}, {"_id": 0})
    return serialize(fresh)


@api.patch("/centres/{centre_id}/status")
async def set_centre_status(centre_id: str, body: dict, user: dict = Depends(require_roles("super_admin"))):
    new_status = body.get("status", "active")
    if new_status not in ("active", "suspended"):
        raise HTTPException(status_code=400, detail="Invalid status")
    await db.centres.update_one({"id": centre_id}, {"$set": {"status": new_status}})
    return {"ok": True, "status": new_status}


@api.delete("/centres/{centre_id}")
async def delete_centre(centre_id: str, user: dict = Depends(require_roles("super_admin"))):
    await db.centres.delete_one({"id": centre_id})
    await db.bookings.delete_many({"centre_id": centre_id})
    await db.reviews.delete_many({"centre_id": centre_id})
    return {"ok": True}


@api.get("/centres/mine/owned")
async def my_centre(user: dict = Depends(require_roles("centre_admin"))):
    c = await db.centres.find_one({"owner_id": user["id"]}, {"_id": 0})
    return c


# ----------------------------- BOOKINGS --------------------------------------
@api.post("/bookings")
async def create_booking(payload: BookingIn, request: Request, creds: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    centre = await db.centres.find_one({"id": payload.centre_id}, {"_id": 0})
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    user_id = None
    if creds and creds.credentials:
        try:
            u = await _user_from_token(creds.credentials)
            user_id = u["id"]
        except HTTPException:
            user_id = None
    booking_id = str(uuid.uuid4())
    doc = payload.model_dump()
    doc.update({
        "id": booking_id,
        "user_id": user_id,
        "centre_name": centre["name"],
        "status": "pending",
        "created_at": now_utc(),
    })
    await db.bookings.insert_one(doc)
    # push notification to centre owner
    if centre.get("owner_id"):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": centre["owner_id"],
            "title": "New booking",
            "body": f"{payload.student_name} booked {payload.subject} ({payload.class_level})",
            "type": "booking",
            "read": False,
            "created_at": now_utc(),
        })
    # notify customer (if logged in)
    if user_id:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "title": "Booking received",
            "body": f"Your booking with {centre['name']} is pending confirmation.",
            "type": "booking",
            "read": False,
            "created_at": now_utc(),
        })
    return serialize(doc)


@api.get("/bookings/mine")
async def my_bookings(user: dict = Depends(get_current_user)):
    docs = await db.bookings.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.get("/bookings/centre/{centre_id}")
async def centre_bookings(centre_id: str, user: dict = Depends(require_roles("centre_admin", "super_admin"))):
    if user["role"] == "centre_admin":
        c = await db.centres.find_one({"id": centre_id})
        if not c or c.get("owner_id") != user["id"]:
            raise HTTPException(status_code=403, detail="Not your centre")
    docs = await db.bookings.find({"centre_id": centre_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.get("/bookings")
async def all_bookings(user: dict = Depends(require_roles("super_admin"))):
    docs = await db.bookings.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.patch("/bookings/{booking_id}/status")
async def update_booking_status(booking_id: str, body: dict, user: dict = Depends(require_roles("centre_admin", "super_admin"))):
    new_status = body.get("status", "confirmed")
    if new_status not in ("pending", "confirmed", "cancelled", "completed"):
        raise HTTPException(status_code=400, detail="Invalid status")
    booking = await db.bookings.find_one({"id": booking_id})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if user["role"] == "centre_admin":
        c = await db.centres.find_one({"id": booking["centre_id"]})
        if not c or c.get("owner_id") != user["id"]:
            raise HTTPException(status_code=403, detail="Not your centre")
    await db.bookings.update_one({"id": booking_id}, {"$set": {"status": new_status}})
    # notify customer
    if booking.get("user_id"):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": booking["user_id"],
            "title": f"Booking {new_status}",
            "body": f"Your booking with {booking.get('centre_name')} was {new_status}.",
            "type": "booking",
            "read": False,
            "created_at": now_utc(),
        })
    return {"ok": True, "status": new_status}


# ----------------------------- REVIEWS ---------------------------------------
@api.post("/reviews")
async def create_review(payload: ReviewIn, user: dict = Depends(get_current_user)):
    centre = await db.centres.find_one({"id": payload.centre_id})
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    # Prevent duplicate review by same user on same centre
    existing = await db.reviews.find_one({"centre_id": payload.centre_id, "user_id": user["id"]})
    if existing:
        await db.reviews.update_one(
            {"id": existing["id"]},
            {"$set": {"rating": payload.rating, "comment": payload.comment, "photos": payload.photos, "updated_at": now_utc()}},
        )
        review_id = existing["id"]
    else:
        review_id = str(uuid.uuid4())
        doc = payload.model_dump()
        doc.update({
            "id": review_id,
            "user_id": user["id"],
            "user_name": user.get("name", "User"),
            "created_at": now_utc(),
        })
        await db.reviews.insert_one(doc)
    cursor = db.reviews.find({"centre_id": payload.centre_id}, {"rating": 1, "_id": 0})
    ratings = [r["rating"] async for r in cursor]
    avg = round(sum(ratings) / len(ratings), 1) if ratings else 5.0
    await db.centres.update_one({"id": payload.centre_id}, {"$set": {"rating": avg, "review_count": len(ratings)}})
    return {"id": review_id, "ok": True}


@api.get("/reviews/centre/{centre_id}")
async def centre_reviews(centre_id: str):
    docs = await db.reviews.find({"centre_id": centre_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


# ----------------------------- NOTIFICATIONS ---------------------------------
@api.get("/notifications")
async def list_notifications(user: dict = Depends(get_current_user)):
    docs = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.post("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"]}, {"$set": {"read": True}})
    return {"ok": True}


@api.patch("/notifications/{nid}/read")
async def mark_one_read(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["id"]}, {"$set": {"read": True}})
    return {"ok": True}


# ----------------------------- LOCATIONS / SUBJECTS --------------------------
@api.get("/locations")
async def list_locations():
    docs = await db.locations.find({}, {"_id": 0}).sort("name", 1).to_list(500)
    return docs


@api.post("/locations")
async def add_location(payload: LocationIn, user: dict = Depends(require_roles("super_admin"))):
    if await db.locations.find_one({"name": payload.name}):
        raise HTTPException(status_code=400, detail="Location exists")
    doc = {"id": str(uuid.uuid4()), "name": payload.name, "created_at": now_utc()}
    await db.locations.insert_one(doc)
    return serialize(doc)


@api.delete("/locations/{lid}")
async def remove_location(lid: str, user: dict = Depends(require_roles("super_admin"))):
    await db.locations.delete_one({"id": lid})
    return {"ok": True}


@api.get("/subjects")
async def list_subjects():
    docs = await db.subjects.find({}, {"_id": 0}).sort("name", 1).to_list(500)
    return docs


@api.post("/subjects")
async def add_subject(payload: SubjectIn, user: dict = Depends(require_roles("super_admin"))):
    if await db.subjects.find_one({"name": payload.name}):
        raise HTTPException(status_code=400, detail="Subject exists")
    doc = {"id": str(uuid.uuid4()), "name": payload.name, "created_at": now_utc()}
    await db.subjects.insert_one(doc)
    return serialize(doc)


@api.delete("/subjects/{sid}")
async def remove_subject(sid: str, user: dict = Depends(require_roles("super_admin"))):
    await db.subjects.delete_one({"id": sid})
    return {"ok": True}


# ----------------------------- ANALYTICS -------------------------------------
@api.get("/analytics/platform")
async def platform_analytics(user: dict = Depends(require_roles("super_admin"))):
    total_centres = await db.centres.count_documents({})
    active_centres = await db.centres.count_documents({"status": "active"})
    total_bookings = await db.bookings.count_documents({})
    confirmed = await db.bookings.count_documents({"status": "confirmed"})
    pending = await db.bookings.count_documents({"status": "pending"})
    total_users = await db.users.count_documents({"role": "customer"})

    # bookings per day last 7 days
    seven = now_utc() - timedelta(days=7)
    pipeline = [
        {"$match": {"created_at": {"$gte": seven}}},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
    ]
    daily = []
    async for d in db.bookings.aggregate(pipeline):
        daily.append({"date": d["_id"], "count": d["count"]})

    return {
        "total_centres": total_centres,
        "active_centres": active_centres,
        "total_bookings": total_bookings,
        "confirmed_bookings": confirmed,
        "pending_bookings": pending,
        "total_users": total_users,
        "daily_bookings": daily,
    }


@api.get("/analytics/centre")
async def centre_analytics(user: dict = Depends(require_roles("centre_admin"))):
    centre = await db.centres.find_one({"owner_id": user["id"]})
    if not centre:
        return {"has_centre": False}
    cid = centre["id"]
    total = await db.bookings.count_documents({"centre_id": cid})
    confirmed = await db.bookings.count_documents({"centre_id": cid, "status": "confirmed"})
    pending = await db.bookings.count_documents({"centre_id": cid, "status": "pending"})
    reviews = await db.reviews.count_documents({"centre_id": cid})

    seven = now_utc() - timedelta(days=7)
    pipeline = [
        {"$match": {"centre_id": cid, "created_at": {"$gte": seven}}},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
            "count": {"$sum": 1},
        }},
        {"$sort": {"_id": 1}},
    ]
    daily = []
    async for d in db.bookings.aggregate(pipeline):
        daily.append({"date": d["_id"], "count": d["count"]})

    # subject breakdown
    subj_pipeline = [
        {"$match": {"centre_id": cid}},
        {"$group": {"_id": "$subject", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]
    by_subject = []
    async for d in db.bookings.aggregate(subj_pipeline):
        by_subject.append({"subject": d["_id"], "count": d["count"]})

    return {
        "has_centre": True,
        "centre_id": cid,
        "total_bookings": total,
        "confirmed_bookings": confirmed,
        "pending_bookings": pending,
        "review_count": reviews,
        "rating": centre.get("rating", 4.7),
        "daily_bookings": daily,
        "by_subject": by_subject,
    }


# ----------------------------- AI RECOMMENDATIONS ----------------------------
@api.post("/recommendations")
async def recommendations(payload: RecommendIn):
    # fetch up to 20 active centres matching loose criteria
    query: dict = {"status": "active"}
    if payload.class_level:
        query["classes"] = payload.class_level
    if payload.location:
        query["location"] = {"$regex": payload.location, "$options": "i"}
    centres = await db.centres.find(query, {"_id": 0}).to_list(20)
    if not centres:
        return {"recommendations": [], "summary": "No matching centres yet. Try broader filters."}

    # Build prompt
    items_brief = [
        {
            "id": c["id"],
            "name": c["name"],
            "location": c.get("location", ""),
            "subjects": c.get("subjects", []),
            "classes": c.get("classes", []),
            "rating": c.get("rating", 4.5),
            "fee": c.get("fee", ""),
            "tagline": c.get("tagline", ""),
        }
        for c in centres
    ]
    student = {
        "class_level": payload.class_level,
        "subjects": payload.subjects,
        "location": payload.location,
    }
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"reco-{uuid.uuid4()}",
            system_message=(
                "You are an expert education advisor for the Lumiqo platform. "
                "Pick the top 3 best-fit tuition centres for this student and "
                "explain in 1-2 short crisp sentences each WHY each centre is a great match. "
                "Reply ONLY with valid JSON: {\"summary\": str, \"top\": [{\"id\": str, \"reason\": str}]}"
            ),
        ).with_model("openai", "gpt-4o-mini")
        msg = UserMessage(text=f"Student: {student}\nCentres: {items_brief}\nReturn the JSON now.")
        text = await chat.send_message(msg)
        import json, re
        m = re.search(r"\{[\s\S]*\}", text)
        data = json.loads(m.group(0)) if m else {"summary": "", "top": []}
        top_ids = {item.get("id"): item.get("reason", "") for item in data.get("top", [])}
        ranked = []
        for c in centres:
            if c["id"] in top_ids:
                c2 = dict(c)
                c2["why"] = top_ids[c["id"]]
                ranked.append(c2)
        return {"recommendations": ranked, "summary": data.get("summary", "")}
    except Exception as e:
        logger.warning(f"AI reco fallback: {e}")
        # fallback ranking by rating
        ranked = sorted(centres, key=lambda x: x.get("rating", 0), reverse=True)[:3]
        for c in ranked:
            c["why"] = f"Top rated centre offering {', '.join(c.get('subjects', [])[:3]) or 'core subjects'} in {c.get('location', 'your area')}."
        return {"recommendations": ranked, "summary": "Curated picks based on rating and subject fit."}


# ----------------------------- ROOT ------------------------------------------
@api.get("/")
async def root():
    return {"app": "Lumiqo", "ok": True}


# ----------------------------- CENTRE ADMIN MGMT (Super Admin only) ----------
@api.post("/admin/centre-admins")
async def create_centre_admin(payload: CreateCentreAdminIn, user: dict = Depends(require_roles("super_admin"))):
    centre = await db.centres.find_one({"id": payload.centre_id})
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    email = payload.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already in use")
    # If centre already has an owner, reject
    if centre.get("owner_id"):
        raise HTTPException(status_code=400, detail="Centre already has an admin")
    user_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": user_id,
        "email": email,
        "name": payload.name.strip(),
        "role": "centre_admin",
        "password_hash": hash_password(payload.password),
        "centre_id": payload.centre_id,
        "created_at": now_utc(),
    })
    await db.centres.update_one({"id": payload.centre_id}, {"$set": {"owner_id": user_id}})
    return {"id": user_id, "email": email, "name": payload.name, "centre_id": payload.centre_id}


@api.get("/admin/centre-admins")
async def list_centre_admins(user: dict = Depends(require_roles("super_admin"))):
    docs = await db.users.find({"role": "centre_admin"}, {"_id": 0, "password_hash": 0}).to_list(500)
    # attach centre name
    for d in docs:
        if d.get("centre_id"):
            c = await db.centres.find_one({"id": d["centre_id"]}, {"_id": 0, "name": 1})
            d["centre_name"] = c.get("name") if c else None
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.delete("/admin/centre-admins/{uid}")
async def delete_centre_admin(uid: str, user: dict = Depends(require_roles("super_admin"))):
    target = await db.users.find_one({"id": uid, "role": "centre_admin"})
    if not target:
        raise HTTPException(status_code=404, detail="Not found")
    if target.get("centre_id"):
        await db.centres.update_one({"id": target["centre_id"]}, {"$set": {"owner_id": None}})
    await db.users.delete_one({"id": uid})
    return {"ok": True}


# ----------------------------- STUDENTS (Centre roster) ----------------------
async def _resolve_centre_for_admin(user: dict) -> dict:
    if user["role"] == "super_admin":
        return None  # super admin can address any centre via path
    centre = await db.centres.find_one({"owner_id": user["id"]})
    if not centre:
        raise HTTPException(status_code=400, detail="No centre linked to this admin")
    return centre


@api.post("/students")
async def add_student(payload: StudentIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    sid = str(uuid.uuid4())
    doc = payload.model_dump()
    doc.update({"id": sid, "centre_id": centre["id"], "created_at": now_utc()})
    await db.students.insert_one(doc)
    return serialize(doc)


@api.get("/students")
async def list_students(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.students.find({"centre_id": centre["id"]}, {"_id": 0}).sort("name", 1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.delete("/students/{sid}")
async def remove_student(sid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    res = await db.students.delete_one({"id": sid, "centre_id": centre["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    await db.attendance.delete_many({"student_id": sid})
    await db.fees.delete_many({"student_id": sid})
    return {"ok": True}


# ----------------------------- ATTENDANCE ------------------------------------
@api.post("/attendance")
async def mark_attendance(payload: AttendanceIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    student = await db.students.find_one({"id": payload.student_id, "centre_id": centre["id"]})
    if not student:
        raise HTTPException(status_code=404, detail="Student not in your centre")
    await db.attendance.update_one(
        {"student_id": payload.student_id, "date": payload.date},
        {"$set": {
            "student_id": payload.student_id,
            "centre_id": centre["id"],
            "date": payload.date,
            "present": payload.present,
            "marked_at": now_utc(),
        }},
        upsert=True,
    )
    return {"ok": True, "present": payload.present}


@api.get("/attendance")
async def get_attendance(date: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.attendance.find({"centre_id": centre["id"], "date": date}, {"_id": 0}).to_list(500)
    return {s["student_id"]: s["present"] for s in docs}


# ----------------------------- FEES ------------------------------------------
@api.post("/fees")
async def mark_fees(payload: FeesIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    student = await db.students.find_one({"id": payload.student_id, "centre_id": centre["id"]})
    if not student:
        raise HTTPException(status_code=404, detail="Student not in your centre")
    amount = payload.amount or student.get("fee_amount", 0)
    await db.fees.update_one(
        {"student_id": payload.student_id, "month": payload.month},
        {"$set": {
            "student_id": payload.student_id,
            "centre_id": centre["id"],
            "month": payload.month,
            "paid": payload.paid,
            "amount": amount,
            "marked_at": now_utc(),
        }},
        upsert=True,
    )
    return {"ok": True, "paid": payload.paid}


@api.get("/fees")
async def get_fees(month: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.fees.find({"centre_id": centre["id"], "month": month}, {"_id": 0}).to_list(500)
    return {s["student_id"]: {"paid": s["paid"], "amount": s.get("amount", 0)} for s in docs}


# ----------------------------- Startup ---------------------------------------
async def seed():
    # indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.centres.create_index("id", unique=True)
    await db.centres.create_index("owner_id")
    await db.bookings.create_index("id", unique=True)
    await db.bookings.create_index("centre_id")
    await db.bookings.create_index("user_id")
    await db.reviews.create_index("centre_id")
    await db.notifications.create_index("user_id")
    await db.students.create_index("centre_id")
    await db.attendance.create_index([("student_id", 1), ("date", 1)], unique=True)
    await db.fees.create_index([("student_id", 1), ("month", 1)], unique=True)

    sa_email = os.environ["SUPER_ADMIN_EMAIL"].lower()
    sa_pass = os.environ["SUPER_ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": sa_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": sa_email,
            "name": "Lumiqo Admin",
            "role": "super_admin",
            "password_hash": hash_password(sa_pass),
            "created_at": now_utc(),
            "centre_id": None,
        })
        logger.info("Seeded super admin")
    elif not verify_password(sa_pass, existing["password_hash"]):
        await db.users.update_one({"email": sa_email}, {"$set": {"password_hash": hash_password(sa_pass)}})

    ce_email = os.environ["DEMO_CENTRE_EMAIL"].lower()
    ce_pass = os.environ["DEMO_CENTRE_PASSWORD"]
    ce_existing = await db.users.find_one({"email": ce_email})
    if not ce_existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": ce_email,
            "name": "Demo Centre Admin",
            "role": "centre_admin",
            "password_hash": hash_password(ce_pass),
            "created_at": now_utc(),
            "centre_id": None,
        })
        logger.info("Seeded centre admin")
    elif not verify_password(ce_pass, ce_existing["password_hash"]):
        await db.users.update_one({"email": ce_email}, {"$set": {"password_hash": hash_password(ce_pass)}})

    # seed master locations & subjects (so admin UI is not empty)
    if await db.locations.count_documents({}) == 0:
        for n in ["Andheri", "Bandra", "Borivali", "Dadar", "Powai", "Thane", "Goregaon", "Malad"]:
            await db.locations.insert_one({"id": str(uuid.uuid4()), "name": n, "created_at": now_utc()})
    if await db.subjects.count_documents({}) == 0:
        for n in ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Hindi", "History", "Geography", "Computer Science", "Economics"]:
            await db.subjects.insert_one({"id": str(uuid.uuid4()), "name": n, "created_at": now_utc()})


@app.on_event("startup")
async def on_startup():
    await seed()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


# ----------------------------- Wire ------------------------------------------
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
