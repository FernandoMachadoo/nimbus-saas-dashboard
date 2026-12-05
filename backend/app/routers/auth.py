from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.config import get_settings
from app.deps import CurrentUser, DbSession, require_open_registration
from app.models import Role, User
from app.ratelimit import limit_login, limit_register
from app.schemas import LoginIn, RegisterIn, TokenOut, UserOut
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _duplicate_email() -> HTTPException:
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail="E-mail já cadastrado")


@router.post(
    "/register",
    response_model=TokenOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_open_registration), Depends(limit_register)],
)
def register(data: RegisterIn, db: DbSession) -> TokenOut:
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise _duplicate_email()

    # Em desenvolvimento, o primeiro usuário da instalação vira administrador
    is_admin = get_settings().first_user_becomes_admin and db.scalar(select(func.count(User.id))) == 0
    user = User(
        name=data.name,
        email=email,
        password_hash=hash_password(data.password),
        company=data.company,
        role=Role.admin if is_admin else Role.member,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Corrida entre dois cadastros com o mesmo e-mail: o índice único decide
        db.rollback()
        raise _duplicate_email() from None
    return TokenOut(access_token=create_access_token(user.id))


@router.post("/login", response_model=TokenOut, dependencies=[Depends(limit_login)])
def login(data: LoginIn, db: DbSession) -> TokenOut:
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="E-mail ou senha incorretos")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada")
    return TokenOut(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user
