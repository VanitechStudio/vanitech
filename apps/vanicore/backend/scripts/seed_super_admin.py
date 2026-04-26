import argparse
import sys

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import func

from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.user import GlobalRole, User


def normalize_email(value: str) -> str:
    return value.strip().lower()


def create_super_admin(email: str, full_name: str, password: str) -> User:
    normalized_email = normalize_email(email)
    try:
        validated_email = TypeAdapter(EmailStr).validate_python(normalized_email)
    except ValidationError as exc:
        raise ValueError("Invalid email address for super_admin") from exc

    normalized_name = full_name.strip()
    if not normalized_name:
        raise ValueError("full_name cannot be empty")

    db = SessionLocal()
    try:
        existing = (
            db.query(User)
            .filter(func.lower(User.email) == str(validated_email).lower())
            .first()
        )
        if existing is not None:
            raise ValueError("A user with this email already exists")

        user = User(
            email=str(validated_email).lower(),
            password_hash=hash_password(password),
            full_name=normalized_name,
            global_role=GlobalRole.super_admin,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Create the first VaniCore super_admin user",
    )
    parser.add_argument("--email", required=True, help="Admin email")
    parser.add_argument("--full-name", required=True, help="Admin full name")
    parser.add_argument("--password", required=True, help="Admin password")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    Base.metadata.create_all(bind=engine)

    try:
        user = create_super_admin(
            email=args.email,
            full_name=args.full_name,
            password=args.password,
        )
    except ValueError as exc:
        print(f"Error: {exc}")
        return 1

    print(f"Created super_admin user: {user.id} ({user.email})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
