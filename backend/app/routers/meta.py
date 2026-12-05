from fastapi import APIRouter

from app.config import get_settings
from app.schemas import MetaOut

router = APIRouter(prefix="/api/meta", tags=["infra"])


@router.get("", response_model=MetaOut)
def meta() -> MetaOut:
    demo_mode = get_settings().demo_mode
    return MetaOut(demo_mode=demo_mode, registration_open=not demo_mode)
