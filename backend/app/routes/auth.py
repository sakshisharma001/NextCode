from datetime import datetime, timedelta, timezone
import hashlib
import re
import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import LoginEvent, OtpChallenge, User
from app.schemas import (
    AuthTokenResponse,
    DemoLoginRequest,
    GoogleAuthRequest,
    LoginAnalyticsResponse,
    LoginEventItem,
    LoginRequest,
    LoginUserItem,
    OtpLoginRequest,
    OtpRequest,
    OtpResponse,
    SignupRequest,
    UserResponse,
)
from app.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    require_teacher,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _normalize_email(email: str) -> str:
    cleaned = email.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@", 1)[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    return cleaned


def _normalize_phone(phone: str) -> str:
    digits = re.sub(r"\D+", "", phone or "")
    if not digits:
        return ""
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) < 10 or len(digits) > 15:
        raise HTTPException(status_code=400, detail="Please enter a valid 10–15 digit mobile number.")
    return digits


def _normalize_target(target: str) -> str:
    raw = target.strip()
    if "@" in raw:
        return _normalize_email(raw)
    return _normalize_phone(raw)


def _hash_otp(code: str) -> str:
    return hashlib.sha256(code.strip().encode("utf-8")).hexdigest()


def _record_login_event(db: Session, user: User, auth_method: str) -> None:
    now = datetime.now(timezone.utc)
    user.login_count = (user.login_count or 0) + 1
    user.last_login_at = now
    db.add(
        LoginEvent(
            user_id=user.id,
            user_name=user.name,
            email=user.email,
            phone=user.phone,
            role=user.role,
            auth_method=auth_method,
            created_at=now,
        )
    )
    db.commit()
    db.refresh(user)


def _verify_otp_challenge(db: Session, targets: list[str], otp_code: str) -> bool:
    clean_targets = [t for t in targets if t]
    if not clean_targets:
        raise HTTPException(status_code=400, detail="No verification target provided for OTP.")

    challenge = db.scalar(
        select(OtpChallenge)
        .where(OtpChallenge.target.in_(clean_targets), OtpChallenge.verified.is_(False))
        .order_by(OtpChallenge.created_at.desc(), OtpChallenge.id.desc())
    )
    if challenge is None:
        raise HTTPException(status_code=400, detail="Please request a fresh OTP code first.")

    now = datetime.now(timezone.utc)
    expires = challenge.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < now:
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new OTP.")

    if challenge.otp_hash != _hash_otp(otp_code):
        raise HTTPException(status_code=401, detail="Invalid 6-digit OTP code.")

    challenge.verified = True
    return True


@router.post("/request-otp", response_model=OtpResponse)
def request_otp(payload: OtpRequest, db: Session = Depends(get_db)) -> OtpResponse:
    """Generate and persist a 6-digit OTP for mobile/email verification or passwordless login."""
    target = _normalize_target(payload.target)
    if not target:
        raise HTTPException(status_code=400, detail="Enter a valid mobile number or email.")

    code = f"{secrets.randbelow(900000) + 100000}"
    now = datetime.now(timezone.utc)

    try:
        if payload.channel == "login":
            user = db.scalar(
                select(User).where(or_(User.email == target, User.phone == target))
            )
            if user is None:
                raise HTTPException(
                    status_code=404,
                    detail="No account found with this email or mobile number. Please sign up first.",
                )

        db.add(
            OtpChallenge(
                target=target,
                channel=payload.channel,
                otp_hash=_hash_otp(code),
                expires_at=now + timedelta(minutes=10),
                verified=False,
            )
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return OtpResponse(
        sent=True,
        target=target,
        expires_in_seconds=600,
        delivery_channel="local-sandbox",
        dev_otp_preview=code,
        message=f"6-digit OTP generated for {target} (valid 10 min).",
    )


@router.post("/signup", response_model=AuthTokenResponse, status_code=201)
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Register a new Student or Teacher account (with phone + OTP verification) and return JWT."""
    email = _normalize_email(payload.email)
    phone = _normalize_phone(payload.phone) if payload.phone.strip() else ""

    try:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")

        if phone:
            dup_phone = db.scalar(select(User).where(User.phone == phone))
            if dup_phone is not None:
                raise HTTPException(status_code=409, detail="An account with this mobile number already exists.")

        phone_verified = False
        if payload.otp_code is not None and payload.otp_code.strip():
            _verify_otp_challenge(db, [phone, email], payload.otp_code)
            phone_verified = True

        user = User(
            name=payload.name.strip(),
            email=email,
            phone=phone,
            phone_verified=phone_verified,
            auth_provider="email",
            password_hash=hash_password(payload.password),
            role=payload.role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        _record_login_event(db, user, "signup")
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return AuthTokenResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Verify email/password credentials, log login audit event, and return JWT."""
    email = _normalize_email(payload.email)
    try:
        user = db.scalar(select(User).where(User.email == email))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    try:
        _record_login_event(db, user, "password")
    except SQLAlchemyError:
        pass

    return AuthTokenResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )


@router.post("/login-otp", response_model=AuthTokenResponse)
def login_with_otp(payload: OtpLoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Verify OTP sent to email or mobile number and issue signed JWT."""
    target = _normalize_target(payload.target)
    try:
        user = db.scalar(select(User).where(or_(User.email == target, User.phone == target)))
        if user is None:
            raise HTTPException(status_code=404, detail="No account registered for this target.")
        _verify_otp_challenge(db, [target, user.email, user.phone], payload.otp_code)
        if target == user.phone:
            user.phone_verified = True
        _record_login_event(db, user, "otp")
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return AuthTokenResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )


@router.post("/google", response_model=AuthTokenResponse)
def continue_with_google(payload: GoogleAuthRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Sign in or register via Google identity and record login analytics."""
    email = _normalize_email(payload.email)
    try:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                name=payload.name.strip(),
                email=email,
                auth_provider="google",
                password_hash=hash_password(secrets.token_hex(16)),
                role=payload.role,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        _record_login_event(db, user, "google")
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return AuthTokenResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )


@router.post("/demo-login", response_model=AuthTokenResponse)
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Issue a real JWT for a seeded Student or Teacher demo account."""
    if payload.role == "teacher":
        demo_email = "teacher@nextcode.dev"
        demo_name = "Prof. Sharma (Teacher)"
    else:
        demo_email = "sakshi@nextcode.dev"
        demo_name = "Sakshi Sharma"

    try:
        user = db.scalar(select(User).where(User.email == demo_email))
        if user is None:
            user = User(
                name=demo_name,
                email=demo_email,
                password_hash=hash_password("nextcode123"),
                role=payload.role,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        _record_login_event(db, user, "demo")
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return AuthTokenResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the currently authenticated user profile."""
    return UserResponse.model_validate(current_user)


@router.get("/login-analytics", response_model=LoginAnalyticsResponse)
def get_login_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(require_teacher),
) -> LoginAnalyticsResponse:
    """Return total user registrations, login counts, phone verification status, and audit trail."""
    users = list(db.scalars(select(User).order_by(User.created_at.desc(), User.id.desc())).all())
    events = list(
        db.scalars(select(LoginEvent).order_by(LoginEvent.created_at.desc(), LoginEvent.id.desc()).limit(30)).all()
    )

    return LoginAnalyticsResponse(
        total_users=len(users),
        total_logins=sum(u.login_count or 0 for u in users),
        verified_phones_count=sum(1 for u in users if u.phone_verified),
        users=[
            LoginUserItem(
                id=u.id,
                name=u.name,
                email=u.email,
                phone=u.phone,
                phone_verified=u.phone_verified,
                role=u.role,  # type: ignore[arg-type]
                auth_provider=u.auth_provider,
                login_count=u.login_count or 0,
                last_login_at=u.last_login_at,
                created_at=u.created_at,
            )
            for u in users
        ],
        recent_events=[
            LoginEventItem(
                id=ev.id,
                user_name=ev.user_name,
                email=ev.email,
                phone=ev.phone,
                role=ev.role,
                auth_method=ev.auth_method,
                created_at=ev.created_at,
            )
            for ev in events
        ],
    )
