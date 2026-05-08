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
RoleType = Literal["super_admin", "centre_admin", "customer", "parent"]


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
    email: str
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
    classes: List[str] = []
    subjects: List[str] = []
    faculty: List[FacultyItem] = []
    batches: List[BatchSlot] = []
    maps_link: str = ""
    lat: Optional[float] = None
    lng: Optional[float] = None
    google_rating: Optional[float] = None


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
        d["profile_completeness"] = _profile_completeness(d)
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
    c["profile_completeness"] = _profile_completeness(c)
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


# ----------------------------- ADMISSIONS / TIMETABLE / NOTES / REPORTS -------
class AdmissionRequestIn(BaseModel):
    centre_id: str
    student_name: str
    class_level: str
    subjects: List[str] = []
    contact: str = ""
    parent_email: str = ""
    note: str = ""


class AdmissionMessageIn(BaseModel):
    text: str


class TimetableSlotIn(BaseModel):
    day: str  # Mon..Sun
    start: str  # HH:MM
    end: str
    subject: str
    batch_id: str = ""
    note: str = ""


class TestEventIn(BaseModel):
    title: str
    subject: str = ""
    class_level: str = ""
    date: str  # YYYY-MM-DD
    time: str = ""
    venue: str = ""
    note: str = ""


class NoteIn(BaseModel):
    subject: str
    chapter: str
    title: str
    body: str = ""
    file_b64: str = ""
    file_name: str = ""


class ReportCardIn(BaseModel):
    student_id: str
    period: str  # e.g. "Feb 2026" or "Term 1"
    marks: List[dict] = []  # [{subject, score, max}]
    attendance_pct: Optional[float] = None
    remarks: str = ""


class StudentUpdateIn(BaseModel):
    name: Optional[str] = None
    contact: Optional[str] = None
    parent_email: Optional[str] = None
    class_level: Optional[str] = None
    subject: Optional[str] = None
    batch_id: Optional[str] = None
    fee_amount: Optional[float] = None


class NearbyIn(BaseModel):
    lat: float
    lng: float
    max_km: float = 50


def _haversine(lat1, lon1, lat2, lon2):
    import math
    R = 6371
    dLat = math.radians(lat2 - lat1); dLon = math.radians(lon2 - lon1)
    a = math.sin(dLat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dLon/2)**2
    return round(R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


async def _log_activity(actor: dict, action: str, target: str = "", meta: Optional[dict] = None):
    await db.activity.insert_one({
        "id": str(uuid.uuid4()),
        "actor_id": actor.get("id"),
        "actor_email": actor.get("email"),
        "actor_role": actor.get("role"),
        "action": action,
        "target": target,
        "meta": meta or {},
        "created_at": now_utc(),
    })


# Admission flow
@api.post("/admissions")
async def request_admission(payload: AdmissionRequestIn, creds: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    centre = await db.centres.find_one({"id": payload.centre_id}, {"_id": 0})
    if not centre:
        raise HTTPException(status_code=404, detail="Institute not found")
    user_id = None
    if creds and creds.credentials:
        try:
            u = await _user_from_token(creds.credentials)
            user_id = u["id"]
        except HTTPException:
            user_id = None
    aid = str(uuid.uuid4())
    doc = payload.model_dump()
    doc.update({
        "id": aid, "user_id": user_id, "centre_name": centre["name"],
        "status": "pending", "created_at": now_utc(),
    })
    await db.admissions.insert_one(doc)
    if centre.get("owner_id"):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": centre["owner_id"],
            "title": "New admission request", "body": f"{payload.student_name} → {', '.join(payload.subjects) or 'subjects TBD'}",
            "type": "admission", "read": False, "created_at": now_utc(),
        })
    return serialize(doc)


@api.get("/admissions/mine")
async def my_admissions(user: dict = Depends(get_current_user)):
    docs = await db.admissions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.get("/admissions/centre")
async def centre_admissions(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.admissions.find({"centre_id": centre["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


def _gen_password(n: int = 8) -> str:
    import secrets, string
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(n))


@api.patch("/admissions/{aid}/status")
async def set_admission_status(aid: str, body: dict, user: dict = Depends(require_roles("centre_admin"))):
    new_status = body.get("status")
    if new_status not in ("accepted", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid status")
    centre = await _resolve_centre_for_admin(user)
    adm = await db.admissions.find_one({"id": aid, "centre_id": centre["id"]})
    if not adm:
        raise HTTPException(status_code=404, detail="Admission not found")
    update = {"status": new_status, "updated_at": now_utc()}
    parent_creds = None
    if new_status == "accepted":
        # create student profile
        student_id = str(uuid.uuid4())
        # generate parent login
        parent_email = (adm.get("parent_email") or f"parent_{student_id[:6]}@lumiqo.local").lower()
        parent_pwd = _gen_password(8)
        # if parent email already in users (re-admission), reuse and link to new student
        parent_user = await db.users.find_one({"email": parent_email})
        if not parent_user:
            parent_uid = str(uuid.uuid4())
            await db.users.insert_one({
                "id": parent_uid, "email": parent_email,
                "name": f"Parent of {adm.get('student_name', 'Student')}",
                "role": "parent", "password_hash": hash_password(parent_pwd),
                "linked_student_ids": [student_id],
                "created_at": now_utc(),
            })
            parent_creds = {"email": parent_email, "password": parent_pwd}
        else:
            await db.users.update_one({"id": parent_user["id"]}, {"$addToSet": {"linked_student_ids": student_id}})
        await db.students.insert_one({
            "id": student_id, "centre_id": centre["id"],
            "name": adm["student_name"], "contact": adm.get("contact", ""),
            "parent_email": parent_email,
            "class_level": adm.get("class_level", ""),
            "subject": ", ".join(adm.get("subjects", []) or []),
            "fee_amount": 0, "created_at": now_utc(),
            "admission_id": aid,
        })
        update["student_id"] = student_id
    await db.admissions.update_one({"id": aid}, {"$set": update})
    # notify requester
    if adm.get("user_id"):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": adm["user_id"],
            "title": f"Admission {new_status}",
            "body": f"Your admission request to {centre['name']} was {new_status}.",
            "type": "admission", "read": False, "created_at": now_utc(),
        })
    await _log_activity(user, f"admission.{new_status}", aid)
    out = {"ok": True, "status": new_status}
    if parent_creds:
        out["parent_credentials"] = parent_creds  # one-time visibility
    return out


@api.get("/admissions/{aid}/messages")
async def get_admission_messages(aid: str, user: dict = Depends(get_current_user)):
    adm = await db.admissions.find_one({"id": aid}, {"_id": 0})
    if not adm:
        raise HTTPException(status_code=404, detail="Not found")
    centre = await db.centres.find_one({"id": adm["centre_id"]}, {"_id": 0})
    if user["role"] == "centre_admin":
        if not centre or centre.get("owner_id") != user["id"]:
            raise HTTPException(status_code=403, detail="Not your institute")
    elif adm.get("user_id") != user["id"] and user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Not your request")
    docs = await db.adm_messages.find({"admission_id": aid}, {"_id": 0}).sort("created_at", 1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.post("/admissions/{aid}/messages")
async def send_admission_message(aid: str, payload: AdmissionMessageIn, user: dict = Depends(get_current_user)):
    adm = await db.admissions.find_one({"id": aid})
    if not adm:
        raise HTTPException(status_code=404, detail="Not found")
    centre = await db.centres.find_one({"id": adm["centre_id"]})
    if user["role"] == "centre_admin":
        if not centre or centre.get("owner_id") != user["id"]:
            raise HTTPException(status_code=403, detail="Not your institute")
    elif adm.get("user_id") != user["id"] and user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Not your request")
    msg = {
        "id": str(uuid.uuid4()), "admission_id": aid,
        "sender_id": user["id"], "sender_role": user["role"],
        "sender_name": user.get("name", "User"),
        "text": payload.text, "created_at": now_utc(),
    }
    await db.adm_messages.insert_one(msg)
    return serialize(dict(msg))


# Offline student creation (institute creates profile directly without admission flow)
@api.post("/students/offline")
async def create_student_offline(payload: StudentIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    sid = str(uuid.uuid4())
    parent_email = (payload.parent_email or f"parent_{sid[:6]}@lumiqo.local").lower()
    parent_pwd = _gen_password(8)
    existing_parent = await db.users.find_one({"email": parent_email})
    parent_creds = None
    if not existing_parent:
        parent_uid = str(uuid.uuid4())
        await db.users.insert_one({
            "id": parent_uid, "email": parent_email,
            "name": f"Parent of {payload.name}",
            "role": "parent", "password_hash": hash_password(parent_pwd),
            "linked_student_ids": [sid], "created_at": now_utc(),
        })
        parent_creds = {"email": parent_email, "password": parent_pwd}
    else:
        await db.users.update_one({"id": existing_parent["id"]}, {"$addToSet": {"linked_student_ids": sid}})
    doc = payload.model_dump()
    doc.update({"id": sid, "centre_id": centre["id"], "parent_email": parent_email, "created_at": now_utc()})
    await db.students.insert_one(doc)
    out = serialize(doc)
    if parent_creds:
        out["parent_credentials"] = parent_creds
    return out


@api.patch("/students/{sid}")
async def update_student(sid: str, payload: StudentUpdateIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        return {"ok": True}
    res = await db.students.update_one({"id": sid, "centre_id": centre["id"]}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


@api.post("/students/{sid}/reset-parent")
async def reset_parent_creds(sid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    student = await db.students.find_one({"id": sid, "centre_id": centre["id"]})
    if not student:
        raise HTTPException(status_code=404, detail="Not found")
    parent = await db.users.find_one({"email": student.get("parent_email")})
    if not parent:
        raise HTTPException(status_code=404, detail="Parent account not found")
    new_pwd = _gen_password(8)
    await db.users.update_one({"id": parent["id"]}, {"$set": {"password_hash": hash_password(new_pwd)}})
    return {"ok": True, "parent_credentials": {"email": parent["email"], "password": new_pwd}}


# Timetable (per centre)
@api.get("/timetable")
async def get_timetable(centre_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    if user["role"] == "centre_admin":
        centre = await _resolve_centre_for_admin(user); cid = centre["id"]
    elif user["role"] == "parent":
        # use first linked student's centre
        sid = (user.get("linked_student_ids") or [None])[0]
        if not sid: return []
        s = await db.students.find_one({"id": sid}); cid = s["centre_id"] if s else None
        if not cid: return []
    else:
        cid = centre_id
        if not cid: return []
    docs = await db.timetable.find({"centre_id": cid}, {"_id": 0}).sort("day", 1).to_list(500)
    return docs


@api.post("/timetable")
async def add_timetable_slot(payload: TimetableSlotIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    doc = payload.model_dump()
    doc.update({"id": str(uuid.uuid4()), "centre_id": centre["id"], "created_at": now_utc()})
    await db.timetable.insert_one(doc)
    return serialize(doc)


@api.delete("/timetable/{tid}")
async def del_timetable_slot(tid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    await db.timetable.delete_one({"id": tid, "centre_id": centre["id"]})
    return {"ok": True}


# Notes / Documents
@api.get("/notes")
async def get_notes(centre_id: Optional[str] = None, subject: Optional[str] = None, user: dict = Depends(get_current_user)):
    if user["role"] == "centre_admin":
        centre = await _resolve_centre_for_admin(user); cid = centre["id"]
    elif user["role"] == "parent":
        sid = (user.get("linked_student_ids") or [None])[0]
        s = await db.students.find_one({"id": sid}) if sid else None
        cid = s["centre_id"] if s else None
        if not cid: return []
    else:
        cid = centre_id
        if not cid: return []
    q: dict = {"centre_id": cid}
    if subject: q["subject"] = subject
    docs = await db.notes.find(q, {"_id": 0, "file_b64": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.get("/notes/{nid}")
async def get_note(nid: str, user: dict = Depends(get_current_user)):
    note = await db.notes.find_one({"id": nid}, {"_id": 0})
    if not note:
        raise HTTPException(status_code=404, detail="Not found")
    if isinstance(note.get("created_at"), datetime):
        note["created_at"] = iso(note["created_at"])
    return note


@api.post("/notes")
async def create_note(payload: NoteIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    doc = payload.model_dump()
    # AI auto-tag note (best-effort, non-blocking failure)
    tags: List[str] = []
    try:
        if doc.get("body") or doc.get("title"):
            from emergentintegrations.llm.chat import LlmChat, UserMessage
            chat = LlmChat(
                api_key=os.environ["EMERGENT_LLM_KEY"],
                session_id=f"tag-{uuid.uuid4()}",
                system_message="You are a study-notes auto-tagger. Reply with ONLY a JSON list of 3-5 short topic tags (lowercase, single/two-word).",
            ).with_model("openai", "gpt-4o-mini")
            text = await chat.send_message(UserMessage(text=f"Subject: {doc.get('subject')}\nChapter: {doc.get('chapter')}\nTitle: {doc.get('title')}\nBody: {doc.get('body','')[:2000]}"))
            import json, re
            m = re.search(r"\[[\s\S]*?\]", text)
            if m:
                tags = json.loads(m.group(0))[:5]
    except Exception as e:
        logger.warning(f"auto-tag failed: {e}")
    doc.update({"id": str(uuid.uuid4()), "centre_id": centre["id"], "tags": tags, "created_at": now_utc()})
    await db.notes.insert_one(doc)
    return {"id": doc["id"], "tags": tags, "ok": True}


@api.delete("/notes/{nid}")
async def delete_note(nid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    await db.notes.delete_one({"id": nid, "centre_id": centre["id"]})
    return {"ok": True}


# Report cards
@api.post("/reports")
async def create_report(payload: ReportCardIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    student = await db.students.find_one({"id": payload.student_id, "centre_id": centre["id"]})
    if not student:
        raise HTTPException(status_code=404, detail="Student not in your institute")
    doc = payload.model_dump()
    doc.update({"id": str(uuid.uuid4()), "centre_id": centre["id"], "created_at": now_utc()})
    await db.reports.insert_one(doc)
    return {"id": doc["id"], "ok": True}


@api.get("/reports/student/{sid}")
async def reports_for_student(sid: str, user: dict = Depends(get_current_user)):
    if user["role"] == "parent":
        if sid not in (user.get("linked_student_ids") or []):
            raise HTTPException(status_code=403, detail="Forbidden")
    elif user["role"] == "centre_admin":
        centre = await _resolve_centre_for_admin(user)
        student = await db.students.find_one({"id": sid, "centre_id": centre["id"]})
        if not student:
            raise HTTPException(status_code=404, detail="Not your student")
    docs = await db.reports.find({"student_id": sid}, {"_id": 0}).sort("created_at", -1).to_list(100)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


# Parent dashboard (one-shot rich response)
@api.get("/parent/dashboard")
async def parent_dashboard(user: dict = Depends(require_roles("parent"))):
    sids = user.get("linked_student_ids") or []
    students = []
    for sid in sids:
        s = await db.students.find_one({"id": sid}, {"_id": 0})
        if not s:
            continue
        centre = await db.centres.find_one({"id": s["centre_id"]}, {"_id": 0}) if s.get("centre_id") else None
        # attendance: last 30 days
        thirty = (now_utc() - timedelta(days=30))
        present_count = await db.attendance.count_documents({"student_id": sid, "present": True, "marked_at": {"$gte": thirty}})
        absent_count = await db.attendance.count_documents({"student_id": sid, "present": False, "marked_at": {"$gte": thirty}})
        # current month fee
        cur_month = now_utc().strftime("%Y-%m")
        fee = await db.fees.find_one({"student_id": sid, "month": cur_month}, {"_id": 0})
        # latest report
        latest = await db.reports.find_one({"student_id": sid}, {"_id": 0}, sort=[("created_at", -1)])
        if latest and isinstance(latest.get("created_at"), datetime):
            latest["created_at"] = iso(latest["created_at"])
        students.append({
            "student": s,
            "centre": {k: centre.get(k) for k in ("id", "name", "location", "phone", "logo", "banner", "maps_link", "timing")} if centre else None,
            "attendance_30d": {"present": present_count, "absent": absent_count},
            "fee_current": fee or {"month": cur_month, "paid": False, "amount": s.get("fee_amount", 0)},
            "latest_report": latest,
        })
    return {"students": students}


# Profile completeness — returned on /centres/{id} and a dedicated endpoint
def _profile_completeness(c: dict) -> int:
    fields = [
        bool(c.get("name")), bool(c.get("tagline")), bool(c.get("location")),
        bool(c.get("phone")), bool(c.get("email")), bool(c.get("about")),
        bool(c.get("fee")), bool(c.get("timing")), bool(c.get("banner")),
        bool(c.get("logo")), bool(c.get("classes")), bool(c.get("subjects")),
        bool(c.get("faculty")), bool(c.get("batches")), bool(c.get("maps_link")),
    ]
    return round(100 * sum(fields) / len(fields))


@api.get("/centres/{centre_id}/completeness")
async def centre_completeness(centre_id: str, user: dict = Depends(require_roles("centre_admin", "super_admin"))):
    c = await db.centres.find_one({"id": centre_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Not found")
    return {"completeness": _profile_completeness(c)}


# Distance (nearest first)
@api.post("/centres/nearby")
async def nearby_centres(payload: NearbyIn):
    docs = await db.centres.find({"status": "active", "lat": {"$ne": None}, "lng": {"$ne": None}}, {"_id": 0}).to_list(500)
    res = []
    for c in docs:
        if c.get("lat") is None or c.get("lng") is None:
            continue
        d = _haversine(payload.lat, payload.lng, c["lat"], c["lng"])
        if d <= payload.max_km:
            c["distance_km"] = d
            res.append(c)
    return sorted(res, key=lambda x: x["distance_km"])


# Activity logs (super admin)
@api.get("/activity")
async def list_activity(user: dict = Depends(require_roles("super_admin"))):
    docs = await db.activity.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


# Data exports (centre admin) — returns CSV strings
@api.get("/export/students")
async def export_students(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.students.find({"centre_id": centre["id"]}, {"_id": 0}).to_list(1000)
    rows = ["name,contact,parent_email,class_level,subject,fee_amount"]
    for s in docs:
        rows.append(",".join(str(s.get(k, "")).replace(",", " ") for k in ("name","contact","parent_email","class_level","subject","fee_amount")))
    return {"csv": "\n".join(rows), "count": len(docs)}


@api.get("/export/attendance")
async def export_attendance(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.attendance.find({"centre_id": centre["id"]}, {"_id": 0}).to_list(10000)
    rows = ["student_id,date,present"]
    for a in docs:
        rows.append(f"{a['student_id']},{a['date']},{a['present']}")
    return {"csv": "\n".join(rows), "count": len(docs)}


@api.get("/export/fees")
async def export_fees(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    docs = await db.fees.find({"centre_id": centre["id"]}, {"_id": 0}).to_list(10000)
    rows = ["student_id,month,paid,amount"]
    for f in docs:
        rows.append(f"{f['student_id']},{f['month']},{f['paid']},{f.get('amount',0)}")
    return {"csv": "\n".join(rows), "count": len(docs)}


# Centre verified flag (super admin only)
@api.patch("/centres/{centre_id}/verified")
async def set_verified(centre_id: str, body: dict, user: dict = Depends(require_roles("super_admin"))):
    val = bool(body.get("verified", True))
    res = await db.centres.update_one({"id": centre_id}, {"$set": {"verified": val}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    await _log_activity(user, f"centre.{'verified' if val else 'unverified'}", centre_id)
    return {"ok": True, "verified": val}


# Tests / Exams scheduler
@api.get("/tests")
async def list_tests(centre_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    if user["role"] == "centre_admin":
        centre = await _resolve_centre_for_admin(user); cid = centre["id"]
    elif user["role"] == "parent":
        sid = (user.get("linked_student_ids") or [None])[0]
        s = await db.students.find_one({"id": sid}) if sid else None
        cid = s["centre_id"] if s else None
        if not cid: return []
    else:
        cid = centre_id
        if not cid: return []
    docs = await db.tests.find({"centre_id": cid}, {"_id": 0}).sort("date", 1).to_list(500)
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.post("/tests")
async def create_test(payload: TestEventIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    doc = payload.model_dump()
    doc.update({"id": str(uuid.uuid4()), "centre_id": centre["id"], "created_at": now_utc()})
    await db.tests.insert_one(doc)
    # notify all linked parents
    students = await db.students.find({"centre_id": centre["id"]}, {"_id": 0, "parent_email": 1}).to_list(500)
    for s in students:
        if s.get("parent_email"):
            parent = await db.users.find_one({"email": s["parent_email"], "role": "parent"})
            if parent:
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": parent["id"],
                    "title": f"Upcoming {payload.title}",
                    "body": f"{payload.subject or 'Test'} on {payload.date} {payload.time}",
                    "type": "exam", "read": False, "created_at": now_utc(),
                })
    return serialize(doc)


@api.delete("/tests/{tid}")
async def delete_test(tid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    await db.tests.delete_one({"id": tid, "centre_id": centre["id"]})
    return {"ok": True}


# Lead value / admission analytics per centre
@api.get("/analytics/centre/leads")
async def centre_lead_analytics(user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    cid = centre["id"]
    total = await db.admissions.count_documents({"centre_id": cid})
    accepted = await db.admissions.count_documents({"centre_id": cid, "status": "accepted"})
    rejected = await db.admissions.count_documents({"centre_id": cid, "status": "rejected"})
    pending = await db.admissions.count_documents({"centre_id": cid, "status": "pending"})
    conversion = round((accepted / total) * 100) if total else 0
    # last 7 days
    seven = now_utc() - timedelta(days=7)
    pipeline = [
        {"$match": {"centre_id": cid, "created_at": {"$gte": seven}}},
        {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}}, "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}},
    ]
    daily = []
    async for d in db.admissions.aggregate(pipeline):
        daily.append({"date": d["_id"], "count": d["count"]})
    return {
        "total": total, "accepted": accepted, "rejected": rejected, "pending": pending,
        "conversion_pct": conversion, "daily": daily,
    }


# PDF report card export (returns HTML for client-side to print via expo-print)
@api.get("/reports/{rid}/html")
async def report_html(rid: str, user: dict = Depends(get_current_user)):
    r = await db.reports.find_one({"id": rid}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    # access control
    if user["role"] == "parent":
        if r["student_id"] not in (user.get("linked_student_ids") or []):
            raise HTTPException(status_code=403, detail="Forbidden")
    elif user["role"] == "centre_admin":
        c = await _resolve_centre_for_admin(user)
        if r.get("centre_id") != c["id"]:
            raise HTTPException(status_code=403, detail="Forbidden")
    student = await db.students.find_one({"id": r["student_id"]}, {"_id": 0})
    centre = await db.centres.find_one({"id": r.get("centre_id")}, {"_id": 0})
    rows = "".join(
        f"<tr><td>{m.get('subject','')}</td><td style='text-align:right'>{m.get('score',0)}</td><td style='text-align:right'>{m.get('max',0)}</td></tr>"
        for m in (r.get("marks") or [])
    )
    total_score = sum(m.get("score", 0) for m in (r.get("marks") or []))
    total_max = sum(m.get("max", 0) for m in (r.get("marks") or []))
    pct = round(100 * total_score / total_max) if total_max else 0
    html = f"""<!DOCTYPE html><html><head><meta charset='utf-8'>
    <style>
      body {{ font-family: 'Helvetica', sans-serif; padding: 36px; color: #0B0F2E; }}
      .header {{ display: flex; align-items: center; gap: 16px; border-bottom: 3px solid #D4A843; padding-bottom: 16px; margin-bottom: 24px; }}
      h1 {{ font-size: 28px; margin: 0; color: #0B0F2E; }}
      .eyebrow {{ color: #7C5CFC; font-size: 11px; letter-spacing: 3px; }}
      .meta {{ color: #6B5FAA; font-size: 13px; }}
      table {{ width: 100%; border-collapse: collapse; margin-top: 16px; }}
      th, td {{ padding: 10px 8px; border-bottom: 1px solid #EDE8FF; font-size: 13px; }}
      th {{ background: #FAF8F2; color: #0B0F2E; text-align: left; }}
      .summary {{ display: flex; gap: 14px; margin: 20px 0; }}
      .pill {{ flex: 1; background: #FAF8F2; padding: 14px; border-radius: 10px; }}
      .pill .num {{ font-size: 22px; color: #D4A843; font-weight: bold; }}
      .pill .lbl {{ font-size: 10px; color: #6B5FAA; letter-spacing: 2px; }}
      .remarks {{ margin-top: 18px; padding: 14px; background: #FAF8F2; border-left: 4px solid #7C5CFC; font-style: italic; }}
      .footer {{ margin-top: 30px; font-size: 11px; color: #6B5FAA; text-align: center; border-top: 1px solid #EDE8FF; padding-top: 12px; }}
    </style></head><body>
    <div class='header'>
      <div>
        <div class='eyebrow'>REPORT CARD</div>
        <h1>{(centre or {}).get('name', 'Lumiqo Institute')}</h1>
        <div class='meta'>{(centre or {}).get('location', '')}</div>
      </div>
    </div>
    <h2 style='font-size:18px;margin:0 0 4px;'>{(student or {}).get('name', 'Student')}</h2>
    <div class='meta'>{(student or {}).get('class_level','')} • {(student or {}).get('subject','')} • {r.get('period','')}</div>
    <div class='summary'>
      <div class='pill'><div class='num'>{pct}%</div><div class='lbl'>OVERALL</div></div>
      <div class='pill'><div class='num'>{r.get('attendance_pct') if r.get('attendance_pct') is not None else '—'}%</div><div class='lbl'>ATTENDANCE</div></div>
      <div class='pill'><div class='num'>{total_score}/{total_max}</div><div class='lbl'>TOTAL</div></div>
    </div>
    <table>
      <thead><tr><th>Subject</th><th style='text-align:right'>Score</th><th style='text-align:right'>Max</th></tr></thead>
      <tbody>{rows}</tbody>
    </table>
    {('<div class="remarks">"' + r['remarks'] + '"</div>') if r.get('remarks') else ''}
    <div class='footer'>Generated by Lumiqo • {now_utc().strftime('%d %b %Y')}</div>
    </body></html>"""
    return {"html": html}


# Smart notification trigger (manual run)
@api.post("/admin/run-notifications")
async def run_notifications(user: dict = Depends(require_roles("super_admin"))):
    # Send fee-due reminders to parents whose current month fee is unpaid
    cur_month = now_utc().strftime("%Y-%m")
    issued = 0
    async for student in db.students.find({}):
        fee = await db.fees.find_one({"student_id": student["id"], "month": cur_month})
        if not fee or not fee.get("paid"):
            parent = await db.users.find_one({"email": student.get("parent_email"), "role": "parent"})
            if parent:
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": parent["id"],
                    "title": "Fee due reminder",
                    "body": f"Monthly fee for {student['name']} ({cur_month}) is pending.",
                    "type": "fee", "read": False, "created_at": now_utc(),
                })
                issued += 1
    # Absence alerts: students absent today
    today = now_utc().strftime("%Y-%m-%d")
    async for att in db.attendance.find({"date": today, "present": False}):
        student = await db.students.find_one({"id": att["student_id"]})
        if student:
            parent = await db.users.find_one({"email": student.get("parent_email"), "role": "parent"})
            if parent:
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": parent["id"],
                    "title": "Absence alert",
                    "body": f"{student['name']} marked absent today.",
                    "type": "attendance", "read": False, "created_at": now_utc(),
                })
                issued += 1
    return {"ok": True, "issued": issued}


# ----------------------------- HOMEWORK / DAILY DIARY ------------------------
class HomeworkIn(BaseModel):
    title: str
    subject: str = ""
    class_level: str = ""
    description: str = ""
    due_date: str = ""  # YYYY-MM-DD
    file_b64: str = ""
    file_name: str = ""


@api.get("/homework")
async def list_homework(user: dict = Depends(get_current_user)):
    if user["role"] == "centre_admin":
        centre = await _resolve_centre_for_admin(user)
        cid = centre["id"]
        docs = await db.homework.find({"centre_id": cid}, {"_id": 0}).sort("created_at", -1).to_list(500)
    elif user["role"] == "parent":
        sids = user.get("linked_student_ids") or []
        if not sids:
            return []
        s = await db.students.find_one({"id": sids[0]})
        if not s:
            return []
        # filter by centre + matching class_level (or empty/general)
        docs = await db.homework.find({
            "centre_id": s["centre_id"],
            "$or": [{"class_level": s.get("class_level", "")}, {"class_level": ""}, {"class_level": None}],
        }, {"_id": 0}).sort("created_at", -1).to_list(500)
    else:
        return []
    for d in docs:
        if isinstance(d.get("created_at"), datetime):
            d["created_at"] = iso(d["created_at"])
    return docs


@api.post("/homework")
async def create_homework(payload: HomeworkIn, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    doc = payload.model_dump()
    doc.update({"id": str(uuid.uuid4()), "centre_id": centre["id"], "created_at": now_utc()})
    await db.homework.insert_one(doc)
    # notify parents in matching class
    q = {"centre_id": centre["id"]}
    if payload.class_level:
        q["class_level"] = payload.class_level
    students = await db.students.find(q, {"_id": 0}).to_list(500)
    for s in students:
        if s.get("parent_email"):
            parent = await db.users.find_one({"email": s["parent_email"], "role": "parent"})
            if parent:
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "user_id": parent["id"],
                    "title": f"New homework: {payload.title}",
                    "body": f"{payload.subject} • due {payload.due_date or 'soon'}",
                    "type": "homework", "read": False, "created_at": now_utc(),
                })
    return serialize(doc)


@api.delete("/homework/{hid}")
async def del_homework(hid: str, user: dict = Depends(require_roles("centre_admin"))):
    centre = await _resolve_centre_for_admin(user)
    await db.homework.delete_one({"id": hid, "centre_id": centre["id"]})
    return {"ok": True}


# ----------------------------- AI CHATBOT (Emergent LLM) ---------------------
class ChatTurnIn(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatIn(BaseModel):
    message: str
    history: List[ChatTurnIn] = []


@api.post("/chatbot")
async def chatbot(payload: ChatIn, user: dict = Depends(get_current_user)):
    """AI study & platform helper. Uses Emergent LLM (gpt-4o-mini)."""
    role = user.get("role", "guest")
    sys_prompt = (
        "You are Lumi, the friendly AI assistant for the Lumiqo tuition platform. "
        f"You're chatting with a user whose role is '{role}'. "
        "Help with: study questions, exam tips, finding tuition centres, navigating the app, "
        "explaining homework concepts, and general academic guidance. "
        "Be concise, warm, and use simple language. Use 1-3 short paragraphs, max 120 words. "
        "If a question is outside academics or the platform, gently redirect."
    )
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"chat-{user['id']}",
            system_message=sys_prompt,
        ).with_model("openai", "gpt-4o-mini")
        # replay last few turns for context
        for turn in (payload.history or [])[-6:]:
            if turn.role == "user":
                await chat.send_message(UserMessage(text=turn.content))
        reply = await chat.send_message(UserMessage(text=payload.message))
        return {"reply": reply.strip()}
    except Exception as e:
        logger.warning(f"chatbot failed: {e}")
        return {
            "reply": (
                "I'm having trouble connecting to my AI brain right now. "
                "Please try again in a moment, or reach out to support at lumiqo@gmail.com 💛"
            ),
        }


# ----------------------------- ROOT ------------------------------------------
@api.get("/")
async def root():
    return {"app": "Lumiqo", "ok": True}


@api.get("/stats/public")
async def public_stats():
    """Live, unauthenticated counts for the landing page."""
    centres = await db.centres.count_documents({"status": "active"})
    bookings = await db.bookings.count_documents({})
    admissions = await db.admissions.count_documents({"status": "accepted"})
    return {
        "centres": centres,
        "bookings": bookings + admissions,  # both flows count as engagements
        "rating": 4.5,
    }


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
    await db.admissions.create_index("centre_id")
    await db.adm_messages.create_index("admission_id")
    await db.timetable.create_index("centre_id")
    await db.notes.create_index("centre_id")
    await db.reports.create_index("student_id")
    await db.activity.create_index("created_at")
    await db.tests.create_index("centre_id")
    await db.homework.create_index("centre_id")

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
