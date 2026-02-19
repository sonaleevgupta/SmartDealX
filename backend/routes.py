# routes.py - All API routes for SmartDealX
import os, uuid, json
from datetime import datetime, timedelta
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from passlib.context import CryptContext
from jose import JWTError, jwt

from database import get_db
from models import User, VendorProfile, Tender, Bid, Rating, Notification, Property
from ai_evaluator import evaluate_bid, detect_anomaly, re_score_all_bids

router = APIRouter()

# ─────────────────────────────────────────────────────────────────
# AUTH HELPERS
# ─────────────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "smartdealx-dev-secret-change-in-production")
ALGORITHM  = "HS256"
TOKEN_EXPIRE_HOURS = 24

pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(data: dict) -> str:
    expire  = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)
    payload = {**data, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise credentials_exception
    return user

def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

def add_notification(db: Session, user_id: str, message: str, notif_type: str = "info"):
    n = Notification(user_id=user_id, message=message, type=notif_type)
    db.add(n)   # caller must db.commit()


# ─────────────────────────────────────────────────────────────────
# PYDANTIC SCHEMAS
# ─────────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    username:     str
    email:        EmailStr
    password:     str
    role:         str = "vendor"          # "admin" | "vendor"
    company_name: Optional[str] = None
    phone:        Optional[str] = None
    specialty:    Optional[str] = None
    address:      Optional[str] = None

class LoginRequest(BaseModel):
    email:    str
    password: str

class TenderCreate(BaseModel):
    title:        str
    description:  Optional[str] = None
    category:     Optional[str] = None
    budget:       Optional[float] = None
    deadline:     Optional[str] = None     # ISO string
    organization: Optional[str] = None

class TenderUpdate(BaseModel):
    title:        Optional[str] = None
    description:  Optional[str] = None
    category:     Optional[str] = None
    budget:       Optional[float] = None
    deadline:     Optional[str] = None
    organization: Optional[str] = None
    status:       Optional[str] = None

class RatingCreate(BaseModel):
    vendor_id: str
    tender_id: str
    score:     float      # 1.0 – 5.0
    comment:   Optional[str] = None

class PropertyCreate(BaseModel):
    name:      str
    location:  Optional[str] = None
    price:     Optional[float] = None
    area_sqft: Optional[float] = None
    bedrooms:  Optional[int] = None
    bathrooms: Optional[int] = None
    amenities: Optional[List[str]] = []
    image_url: Optional[str] = None
    rating:    Optional[float] = 0.0


# ─────────────────────────────────────────────────────────────────
# HEALTH CHECK
# ─────────────────────────────────────────────────────────────────
@router.get("/health")
async def health():
    return {"status": "ok", "message": "SmartDealX API running"}


# ─────────────────────────────────────────────────────────────────
# AUTH ROUTES
# ─────────────────────────────────────────────────────────────────
@router.post("/auth/register", status_code=201)
async def register(data: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(400, "Email already registered")
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(400, "Username already taken")
    if data.role not in ("admin", "vendor"):
        raise HTTPException(400, "role must be 'admin' or 'vendor'")
    if data.role == "vendor" and not data.company_name:
        raise HTTPException(400, "company_name is required for vendors")

    user = User(
        username=data.username,
        email=data.email,
        password=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    db.flush()   # get user.id before commit

    if data.role == "vendor":
        profile = VendorProfile(
            user_id=user.id,
            company_name=data.company_name,
            contact_phone=data.phone,
            specialty=data.specialty,
            address=data.address,
        )
        db.add(profile)

    db.commit()
    db.refresh(user)
    token = create_token({"sub": user.id, "role": user.role})
    return {"token": token, "user": user.to_dict()}


@router.post("/auth/login")
async def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.password):
        raise HTTPException(401, "Invalid email or password")

    token = create_token({"sub": user.id, "role": user.role})
    profile = None
    if user.role == "vendor" and user.vendor_profile:
        profile = user.vendor_profile.to_dict()
    return {"token": token, "user": user.to_dict(), "profile": profile}


@router.get("/auth/me")
async def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = None
    if current_user.role == "vendor" and current_user.vendor_profile:
        profile = current_user.vendor_profile.to_dict()
    return {"user": current_user.to_dict(), "profile": profile}


# ─────────────────────────────────────────────────────────────────
# TENDER ROUTES
# ─────────────────────────────────────────────────────────────────
@router.get("/tenders")
async def list_tenders(
    status:   Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    q = db.query(Tender)
    if status:
        q = q.filter(Tender.status == status)
    if category:
        q = q.filter(Tender.category == category)
    tenders = q.order_by(Tender.created_at.desc()).all()
    return [t.to_dict() for t in tenders]


@router.post("/tenders", status_code=201)
async def create_tender(
    data: TenderCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    deadline = None
    if data.deadline:
        try:
            deadline = datetime.fromisoformat(data.deadline.replace("Z", "+00:00"))
        except ValueError:
            raise HTTPException(400, "Invalid deadline format. Use ISO 8601.")

    tender = Tender(
        title=data.title,
        description=data.description,
        category=data.category,
        budget=data.budget,
        deadline=deadline,
        organization=data.organization,
        created_by=current_user.id,
    )
    db.add(tender)
    db.commit()
    db.refresh(tender)
    return tender.to_dict()


@router.get("/tenders/{tender_id}")
async def get_tender(tender_id: str, db: Session = Depends(get_db)):
    tender = db.query(Tender).filter(Tender.id == tender_id).first()
    if not tender:
        raise HTTPException(404, "Tender not found")
    result = tender.to_dict()
    result["bids"] = [b.to_dict() for b in tender.bids]
    return result


@router.patch("/tenders/{tender_id}")
async def update_tender(
    tender_id: str,
    data: TenderUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    tender = db.query(Tender).filter(Tender.id == tender_id).first()
    if not tender:
        raise HTTPException(404, "Tender not found")

    for field, value in data.dict(exclude_unset=True).items():
        if field == "deadline" and value:
            try:
                value = datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError:
                raise HTTPException(400, "Invalid deadline format")
        setattr(tender, field, value)

    db.commit()
    db.refresh(tender)
    return tender.to_dict()


@router.delete("/tenders/{tender_id}", status_code=204)
async def delete_tender(
    tender_id: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    tender = db.query(Tender).filter(Tender.id == tender_id).first()
    if not tender:
        raise HTTPException(404, "Tender not found")
    db.delete(tender)
    db.commit()


# ─────────────────────────────────────────────────────────────────
# BID ROUTES
# ─────────────────────────────────────────────────────────────────
@router.post("/tenders/{tender_id}/bids", status_code=201)
async def submit_bid(
    tender_id:     str,
    amount:        float        = Form(...),
    delivery_days: int          = Form(...),
    proposal:      str          = Form(""),
    document:      UploadFile   = File(None),
    current_user:  User         = Depends(get_current_user),
    db:            Session      = Depends(get_db)
):
    if current_user.role != "vendor":
        raise HTTPException(403, "Only vendors can submit bids")

    tender = db.query(Tender).filter(Tender.id == tender_id).first()
    if not tender:
        raise HTTPException(404, "Tender not found")
    if tender.status != "active":
        raise HTTPException(400, f"Tender is {tender.status} – cannot accept new bids")

    # Check vendor has not already bid on this tender
    existing = db.query(Bid).filter(
        Bid.tender_id == tender_id,
        Bid.vendor_id == current_user.id
    ).first()
    if existing:
        raise HTTPException(400, "You have already submitted a bid for this tender")

    # Save uploaded file
    doc_path = None
    if document and document.filename:
        ext = document.filename.rsplit(".", 1)[-1].lower()
        if ext not in ("pdf", "doc", "docx"):
            raise HTTPException(400, "Only PDF, DOC, DOCX files are allowed")
        filename = f"{uuid.uuid4()}.{ext}"
        file_path = os.path.join(UPLOAD_DIR, filename)
        content = await document.read()
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(400, "File must be under 5 MB")
        with open(file_path, "wb") as f:
            f.write(content)
        doc_path = file_path

    bid = Bid(
        tender_id=tender_id,
        vendor_id=current_user.id,
        amount=amount,
        delivery_days=delivery_days,
        proposal=proposal,
        document_path=doc_path,
    )
    db.add(bid)
    db.flush()

    # Re-score ALL bids for this tender (scores change when a new bid arrives)
    all_bids = db.query(Bid).filter(Bid.tender_id == tender_id).all()
    for b, score, is_anomaly in re_score_all_bids(all_bids):
        b.ai_score   = score
        b.is_anomaly = is_anomaly

    # Update vendor's total_bids counter
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == current_user.id).first()
    if profile:
        profile.total_bids += 1

    # Notify admins
    admins = db.query(User).filter(User.role == "admin").all()
    company = profile.company_name if profile else current_user.username
    for admin in admins:
        add_notification(
            db, admin.id,
            f"New bid on '{tender.title}' from {company} – ₹{amount:,.0f}",
            "info"
        )

    db.commit()
    db.refresh(bid)
    return bid.to_dict()


@router.get("/bids/my")
async def my_bids(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    bids = db.query(Bid).filter(Bid.vendor_id == current_user.id).order_by(Bid.created_at.desc()).all()
    result = []
    for b in bids:
        d = b.to_dict()
        d["tender_title"] = b.tender.title if b.tender else None
        d["tender_organization"] = b.tender.organization if b.tender else None
        d["tender_status"] = b.tender.status if b.tender else None
        result.append(d)
    return result


@router.post("/bids/{bid_id}/award")
async def award_bid(
    bid_id: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    bid = db.query(Bid).filter(Bid.id == bid_id).first()
    if not bid:
        raise HTTPException(404, "Bid not found")

    tender = bid.tender
    if not tender:
        raise HTTPException(404, "Tender not found")

    # Mark this bid as awarded, reject all others
    all_bids = db.query(Bid).filter(Bid.tender_id == tender.id).all()
    for b in all_bids:
        b.status = "awarded" if b.id == bid_id else "rejected"

    tender.status = "awarded"

    # Update vendor's won_bids
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == bid.vendor_id).first()
    if profile:
        profile.won_bids += 1
        # Recalculate rating from all ratings
        all_ratings = db.query(Rating).filter(Rating.vendor_id == bid.vendor_id).all()
        if all_ratings:
            profile.rating = round(sum(r.score for r in all_ratings) / len(all_ratings), 2)

    # Notify awarded vendor
    add_notification(
        db, bid.vendor_id,
        f"Congratulations! Your bid on '{tender.title}' has been awarded! 🎉",
        "success"
    )
    # Notify rejected vendors
    for b in all_bids:
        if b.id != bid_id:
            add_notification(
                db, b.vendor_id,
                f"Your bid on '{tender.title}' was not selected this time.",
                "info"
            )

    db.commit()
    return {"message": "Bid awarded successfully", "bid_id": bid_id, "tender_id": tender.id}


# ─────────────────────────────────────────────────────────────────
# VENDOR ROUTES
# ─────────────────────────────────────────────────────────────────
@router.get("/vendors")
async def list_vendors(db: Session = Depends(get_db)):
    profiles = db.query(VendorProfile).order_by(VendorProfile.rating.desc()).all()
    return [p.to_dict() for p in profiles]


@router.get("/vendors/me")
async def my_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "vendor":
        raise HTTPException(403, "Vendors only")
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(404, "Vendor profile not found")
    return profile.to_dict()


@router.get("/vendors/{vendor_id}")
async def get_vendor(vendor_id: str, db: Session = Depends(get_db)):
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == vendor_id).first()
    if not profile:
        raise HTTPException(404, "Vendor not found")
    return profile.to_dict()


@router.patch("/vendors/me/verify")
async def toggle_verify(
    vendor_id: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == vendor_id).first()
    if not profile:
        raise HTTPException(404, "Vendor not found")
    profile.is_verified = not profile.is_verified
    db.commit()
    return {"is_verified": profile.is_verified}


# ─────────────────────────────────────────────────────────────────
# RATING ROUTES
# ─────────────────────────────────────────────────────────────────
@router.post("/ratings", status_code=201)
async def create_rating(
    data: RatingCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    if not (1.0 <= data.score <= 5.0):
        raise HTTPException(400, "Score must be between 1.0 and 5.0")

    # Prevent duplicate rating for same vendor+tender
    existing = db.query(Rating).filter(
        Rating.vendor_id == data.vendor_id,
        Rating.tender_id == data.tender_id
    ).first()
    if existing:
        raise HTTPException(400, "Already rated this vendor for this tender")

    rating = Rating(
        vendor_id=data.vendor_id,
        tender_id=data.tender_id,
        rated_by=current_user.id,
        score=data.score,
        comment=data.comment,
    )
    db.add(rating)
    db.flush()

    # Recompute vendor's average rating
    all_ratings = db.query(Rating).filter(Rating.vendor_id == data.vendor_id).all()
    profile = db.query(VendorProfile).filter(VendorProfile.user_id == data.vendor_id).first()
    if profile and all_ratings:
        profile.rating = round(sum(r.score for r in all_ratings) / len(all_ratings), 2)

    add_notification(
        db, data.vendor_id,
        f"You received a rating of {data.score}/5 ⭐",
        "info"
    )

    db.commit()
    db.refresh(rating)
    return rating.to_dict()


@router.get("/ratings/vendor/{vendor_id}")
async def vendor_ratings(vendor_id: str, db: Session = Depends(get_db)):
    ratings = db.query(Rating).filter(Rating.vendor_id == vendor_id).all()
    return [r.to_dict() for r in ratings]


# ─────────────────────────────────────────────────────────────────
# NOTIFICATION ROUTES
# ─────────────────────────────────────────────────────────────────
@router.get("/notifications")
async def get_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notifs = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(Notification.created_at.desc()).limit(50).all()
    return [n.to_dict() for n in notifs]


@router.patch("/notifications/{notif_id}/read")
async def mark_read(notif_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(
        Notification.id == notif_id,
        Notification.user_id == current_user.id
    ).first()
    if not n:
        raise HTTPException(404, "Notification not found")
    n.is_read = True
    db.commit()
    return {"ok": True}


@router.patch("/notifications/read-all")
async def mark_all_read(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"ok": True}


# ─────────────────────────────────────────────────────────────────
# PROPERTY ROUTES
# ─────────────────────────────────────────────────────────────────
@router.get("/properties")
async def list_properties(db: Session = Depends(get_db)):
    props = db.query(Property).order_by(Property.created_at.desc()).all()
    return [p.to_dict() for p in props]


@router.post("/properties", status_code=201)
async def create_property(
    data: PropertyCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    prop = Property(
        name=data.name,
        location=data.location,
        price=data.price,
        area_sqft=data.area_sqft,
        bedrooms=data.bedrooms,
        bathrooms=data.bathrooms,
        amenities=json.dumps(data.amenities or []),
        image_url=data.image_url,
        rating=data.rating or 0.0,
    )
    db.add(prop)
    db.commit()
    db.refresh(prop)
    return prop.to_dict()


@router.delete("/properties/{prop_id}", status_code=204)
async def delete_property(
    prop_id: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    prop = db.query(Property).filter(Property.id == prop_id).first()
    if not prop:
        raise HTTPException(404, "Property not found")
    db.delete(prop)
    db.commit()


# ─────────────────────────────────────────────────────────────────
# ADMIN STATS ROUTE
# ─────────────────────────────────────────────────────────────────
@router.get("/admin/stats")
async def admin_stats(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_tenders = db.query(Tender).count()
    active_tenders = db.query(Tender).filter(Tender.status == "active").count()
    total_vendors  = db.query(VendorProfile).count()
    total_bids     = db.query(Bid).count()
    awarded_tenders = db.query(Tender).filter(Tender.status == "awarded").count()

    # Category breakdown
    from sqlalchemy import func as sqlfunc
    categories = db.query(Tender.category, sqlfunc.count(Tender.id)).group_by(Tender.category).all()

    return {
        "total_tenders": total_tenders,
        "active_tenders": active_tenders,
        "awarded_tenders": awarded_tenders,
        "total_vendors": total_vendors,
        "total_bids": total_bids,
        "categories": [{"name": c[0] or "Uncategorized", "value": c[1]} for c in categories],
    }