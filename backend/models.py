# models.py - All database tables for SmartDealX
from sqlalchemy import Column, String, DateTime, Integer, Text, Float, Boolean, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from database import Base, engine
import uuid


def gen_uuid():
    return str(uuid.uuid4())


# ─────────────────────────────────────────────────────────────────
# USER  (role = "admin" or "vendor")
# ─────────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id         = Column(String(36),  primary_key=True, default=gen_uuid)
    username   = Column(String(100), unique=True, nullable=False, index=True)
    email      = Column(String(255), unique=True, nullable=False)
    password   = Column(String(255), nullable=False)          # bcrypt hash - NEVER plain text
    role       = Column(String(20),  nullable=False, default="vendor")
    created_at = Column(DateTime,    server_default=func.now())
    updated_at = Column(DateTime,    server_default=func.now(), onupdate=func.now())

    vendor_profile   = relationship("VendorProfile", back_populates="user", uselist=False)
    tenders          = relationship("Tender",         back_populates="creator")
    bids             = relationship("Bid",            back_populates="vendor")
    ratings_given    = relationship("Rating",         foreign_keys="Rating.rated_by",  back_populates="rater")
    ratings_received = relationship("Rating",         foreign_keys="Rating.vendor_id", back_populates="vendor")
    notifications    = relationship("Notification",   back_populates="user")

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ─────────────────────────────────────────────────────────────────
# VENDOR PROFILE
# ─────────────────────────────────────────────────────────────────
class VendorProfile(Base):
    __tablename__ = "vendor_profiles"

    id            = Column(String(36),  primary_key=True, default=gen_uuid)
    user_id       = Column(String(36),  ForeignKey("users.id"), unique=True, nullable=False)
    company_name  = Column(String(255), nullable=False)
    contact_phone = Column(String(20))
    address       = Column(Text)
    specialty     = Column(String(255))
    rating        = Column(Float,   default=0.0)
    total_bids    = Column(Integer, default=0)
    won_bids      = Column(Integer, default=0)
    is_verified   = Column(Boolean, default=False)
    created_at    = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="vendor_profile")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "company_name": self.company_name,
            "contact_phone": self.contact_phone,
            "address": self.address,
            "specialty": self.specialty,
            "rating": self.rating,
            "total_bids": self.total_bids,
            "won_bids": self.won_bids,
            "is_verified": self.is_verified,
            "win_rate": round((self.won_bids / self.total_bids * 100), 1) if self.total_bids > 0 else 0,
        }


# ─────────────────────────────────────────────────────────────────
# TENDER
# ─────────────────────────────────────────────────────────────────
class Tender(Base):
    __tablename__ = "tenders"

    id           = Column(String(36),  primary_key=True, default=gen_uuid)
    title        = Column(String(255), nullable=False)
    description  = Column(Text)
    category     = Column(String(100))
    budget       = Column(Float)
    deadline     = Column(DateTime)
    organization = Column(String(255))
    status       = Column(String(20),  default="active")   # active | closed | awarded
    created_by   = Column(String(36),  ForeignKey("users.id"))
    created_at   = Column(DateTime,    server_default=func.now())
    updated_at   = Column(DateTime,    server_default=func.now(), onupdate=func.now())

    creator = relationship("User",   back_populates="tenders")
    bids    = relationship("Bid",    back_populates="tender", cascade="all, delete-orphan")
    ratings = relationship("Rating", back_populates="tender")

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "category": self.category,
            "budget": self.budget,
            "deadline": self.deadline.isoformat() if self.deadline else None,
            "organization": self.organization,
            "status": self.status,
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "bid_count": len(self.bids) if self.bids else 0,
        }


# ─────────────────────────────────────────────────────────────────
# BID
# ─────────────────────────────────────────────────────────────────
class Bid(Base):
    __tablename__ = "bids"

    id            = Column(String(36),  primary_key=True, default=gen_uuid)
    tender_id     = Column(String(36),  ForeignKey("tenders.id"), nullable=False)
    vendor_id     = Column(String(36),  ForeignKey("users.id"),   nullable=False)
    amount        = Column(Float,       nullable=False)
    delivery_days = Column(Integer,     nullable=False)
    proposal      = Column(Text)
    document_path = Column(String(500))
    status        = Column(String(20),  default="submitted")  # submitted | under_review | awarded | rejected
    ai_score      = Column(Float,       default=0.0)
    is_anomaly    = Column(Boolean,     default=False)
    created_at    = Column(DateTime,    server_default=func.now())

    tender = relationship("Tender", back_populates="bids")
    vendor = relationship("User",   back_populates="bids")

    def to_dict(self):
        vp = self.vendor.vendor_profile if self.vendor else None
        return {
            "id": self.id,
            "tender_id": self.tender_id,
            "vendor_id": self.vendor_id,
            "amount": self.amount,
            "delivery_days": self.delivery_days,
            "proposal": self.proposal,
            "document_path": self.document_path,
            "status": self.status,
            "ai_score": self.ai_score,
            "is_anomaly": self.is_anomaly,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "vendor_name": vp.company_name if vp else (self.vendor.username if self.vendor else None),
            "vendor_rating": vp.rating if vp else 0,
        }


# ─────────────────────────────────────────────────────────────────
# RATING
# ─────────────────────────────────────────────────────────────────
class Rating(Base):
    __tablename__ = "ratings"

    id         = Column(String(36), primary_key=True, default=gen_uuid)
    vendor_id  = Column(String(36), ForeignKey("users.id"),   nullable=False)
    tender_id  = Column(String(36), ForeignKey("tenders.id"), nullable=False)
    rated_by   = Column(String(36), ForeignKey("users.id"),   nullable=False)
    score      = Column(Float,      nullable=False)    # 1.0 – 5.0
    comment    = Column(Text)
    created_at = Column(DateTime,   server_default=func.now())

    vendor = relationship("User",   foreign_keys=[vendor_id], back_populates="ratings_received")
    rater  = relationship("User",   foreign_keys=[rated_by],  back_populates="ratings_given")
    tender = relationship("Tender", back_populates="ratings")

    def to_dict(self):
        return {
            "id": self.id,
            "vendor_id": self.vendor_id,
            "tender_id": self.tender_id,
            "score": self.score,
            "comment": self.comment,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ─────────────────────────────────────────────────────────────────
# NOTIFICATION
# ─────────────────────────────────────────────────────────────────
class Notification(Base):
    __tablename__ = "notifications"

    id         = Column(String(36),  primary_key=True, default=gen_uuid)
    user_id    = Column(String(36),  ForeignKey("users.id"), nullable=False)
    message    = Column(String(500), nullable=False)
    type       = Column(String(50),  default="info")   # info | success | warning | alert
    is_read    = Column(Boolean,     default=False)
    created_at = Column(DateTime,    server_default=func.now())

    user = relationship("User", back_populates="notifications")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "message": self.message,
            "type": self.type,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ─────────────────────────────────────────────────────────────────
# PROPERTY  (for property comparison feature)
# ─────────────────────────────────────────────────────────────────
class Property(Base):
    __tablename__ = "properties"

    id        = Column(String(36),  primary_key=True, default=gen_uuid)
    name      = Column(String(255), nullable=False)
    location  = Column(String(255))
    price     = Column(Float)
    area_sqft = Column(Float)
    bedrooms  = Column(Integer)
    bathrooms = Column(Integer)
    amenities = Column(Text)        # JSON string e.g. '["Gym","Pool","Parking"]'
    image_url = Column(String(500))
    rating    = Column(Float, default=0.0)
    created_at = Column(DateTime, server_default=func.now())

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "name": self.name,
            "location": self.location,
            "price": self.price,
            "area_sqft": self.area_sqft,
            "bedrooms": self.bedrooms,
            "bathrooms": self.bathrooms,
            "amenities": json.loads(self.amenities) if self.amenities else [],
            "image_url": self.image_url,
            "rating": self.rating,
        }