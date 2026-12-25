import asyncio
from sqlalchemy import select
from app.database.session import AsyncSessionLocal
from app.database.models import User
from app.core.auth import hash_password

async def main():
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(User).where(User.email == "admin@trading.local"))
        admin = res.scalar_one_or_none()
        if admin:
            print("admin@trading.local already exists. Updating password to Admin123! and verifying email...")
            admin.role = "CEO"  # type: ignore
            admin.hashed_password = hash_password("Admin123!")  # type: ignore
            admin.is_active = True  # type: ignore
            admin.email_verified = True  # type: ignore
        else:
            print("Creating admin@trading.local as CEO with password Admin123!...")
            new_admin = User(
                email="admin@trading.local",
                username="admin",
                hashed_password=hash_password("Admin123!"),
                role="CEO",
                is_active=True,
                email_verified=True
            )
            db.add(new_admin)
        await db.commit()
        print("Done!")

if __name__ == "__main__":
    asyncio.run(main())
