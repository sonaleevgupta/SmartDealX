# backend/seed.py
# Run this ONCE to create demo accounts and sample data
# Usage:  cd backend && python seed.py

import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from database import SessionLocal, init_db
from models import User, VendorProfile, Tender, Property
from passlib.context import CryptContext
import uuid, json
from datetime import datetime, timedelta

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def seed():
    init_db()
    db = SessionLocal()

    # ── Admin ───────────────────────────────────────────────────────
    if not db.query(User).filter(User.email == "admin@smartdealx.com").first():
        admin = User(
            id=str(uuid.uuid4()),
            username="admin",
            email="admin@smartdealx.com",
            password=pwd_context.hash("admin123"),
            role="admin",
        )
        db.add(admin)
        print("✅ Created admin: admin@smartdealx.com / admin123")
    else:
        print("⏭  Admin already exists")

    # ── Sample Vendors ───────────────────────────────────────────────
    vendors_data = [
        {
            "email": "vendor@company.com",   "username": "techsolutions",
            "company": "TechSolutions Pvt Ltd", "specialty": "IT Infrastructure",
            "phone": "+91 98765 43210", "rating": 4.8,
        },
        {
            "email": "buildright@example.com", "username": "buildright",
            "company": "BuildRight Construction", "specialty": "Civil Works",
            "phone": "+91 91234 56789", "rating": 4.2,
        },
        {
            "email": "solarfirst@example.com", "username": "solarfirst",
            "company": "SolarFirst Energy", "specialty": "Renewable Energy",
            "phone": "+91 99887 65432", "rating": 4.9,
        },
    ]
    for i, v in enumerate(vendors_data):
        if not db.query(User).filter(User.email == v["email"]).first():
            uid = str(uuid.uuid4())
            user = User(
                id=uid, username=v["username"], email=v["email"],
                password=pwd_context.hash("vendor123"), role="vendor",
            )
            db.add(user)
            db.flush()
            profile = VendorProfile(
                user_id=user.id, company_name=v["company"],
                contact_phone=v["phone"], specialty=v["specialty"],
                rating=v["rating"], total_bids=10+i*5, won_bids=3+i,
                is_verified=True,
            )
            db.add(profile)
            print(f"✅ Created vendor: {v['email']} / vendor123")

    # ── Sample Tenders ───────────────────────────────────────────────
    db.flush()
    admin_user = db.query(User).filter(User.email == "admin@smartdealx.com").first()

    tenders_data = [
        {
            "title": "Smart City Infrastructure Development",
            "organization": "Mumbai Municipal Corporation",
            "category": "Construction",
            "budget": 500_000_000,
            "deadline": datetime.now() + timedelta(days=30),
            "description": "Development of smart traffic management systems and road infrastructure upgrades in South Mumbai.",
        },
        {
            "title": "Hospital IT Systems Upgrade",
            "organization": "Apex Healthcare Trust",
            "category": "Technology",
            "budget": 25_000_000,
            "deadline": datetime.now() + timedelta(days=20),
            "description": "Complete overhaul of patient management systems and cloud infrastructure migration.",
        },
        {
            "title": "Solar Power Plant Installation",
            "organization": "Green Energy Maharashtra",
            "category": "Energy",
            "budget": 150_000_000,
            "deadline": datetime.now() + timedelta(days=45),
            "description": "Installation of 5MW solar power plant in Pune district.",
        },
        {
            "title": "Educational Tablet Supply",
            "organization": "Department of Education",
            "category": "Supply",
            "budget": 7_500_000,
            "deadline": datetime.now() + timedelta(days=10),
            "description": "Supply of 5000 educational tablets for rural schools in Maharashtra.",
        },
    ]
    existing_count = db.query(Tender).count()
    if existing_count == 0 and admin_user:
        for t in tenders_data:
            tender = Tender(
                id=str(uuid.uuid4()),
                created_by=admin_user.id,
                status="active",
                **t,
            )
            db.add(tender)
        print(f"✅ Created {len(tenders_data)} sample tenders")

    # ── Sample Properties ────────────────────────────────────────────
    if db.query(Property).count() == 0:
        props = [
            {
                "name": "Skyline Heights – 3BHK", "location": "Andheri West, Mumbai",
                "price": 35_000_000, "area_sqft": 1450, "bedrooms": 3, "bathrooms": 2,
                "amenities": json.dumps(["Gym", "Pool", "Parking", "24/7 Security"]),
                "image_url": "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&auto=format&fit=crop&q=60",
                "rating": 4.5,
            },
            {
                "name": "Green Valley Villa", "location": "Lonavala",
                "price": 42_000_000, "area_sqft": 3200, "bedrooms": 4, "bathrooms": 3,
                "amenities": json.dumps(["Garden", "Pool", "Parking", "Terrace", "Modular Kitchen"]),
                "image_url": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&auto=format&fit=crop&q=60",
                "rating": 4.8,
            },
            {
                "name": "Urban Space Apartments", "location": "Pune IT Park",
                "price": 12_000_000, "area_sqft": 950, "bedrooms": 2, "bathrooms": 1,
                "amenities": json.dumps(["Gym", "Power Backup", "Parking"]),
                "image_url": "https://images.unsplash.com/photo-1484154218962-a1c002085d2f?w=800&auto=format&fit=crop&q=60",
                "rating": 4.0,
            },
        ]
        for p in props:
            db.add(Property(id=str(uuid.uuid4()), **p))
        print(f"✅ Created {len(props)} sample properties")

    db.commit()
    db.close()
    print("\n🚀 Database seeded! You can now run the server.")
    print("   Backend: cd backend && python main.py")
    print("   Frontend: npm run dev:client")

if __name__ == "__main__":
    seed()