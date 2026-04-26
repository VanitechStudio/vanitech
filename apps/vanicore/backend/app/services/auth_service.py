from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import verify_password
from app.models.user import User


def normalize_email(value: str) -> str:
    return value.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    normalized_email = normalize_email(email)
    return (
        db.query(User)
        .filter(func.lower(User.email) == normalized_email)
        .first()
    )


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    user = get_user_by_email(db, email)
    if user is None:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user
