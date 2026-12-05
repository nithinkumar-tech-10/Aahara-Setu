import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)


@dataclass(frozen=True)
class Settings:
    project_id: str = os.getenv("FIREBASE_PROJECT_ID", "aaharsetu-local")
    storage_bucket: str = os.getenv("FIREBASE_STORAGE_BUCKET", "aaharsetu-local.appspot.com")
    frontend_origin: str = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
    otp_length: int = int(os.getenv("OTP_LENGTH", "4"))
    emulators: bool = os.getenv("USE_FIREBASE_EMULATORS", "1").lower() in {"1", "true", "yes"}
    demo_auto_verify: bool = os.getenv("DEMO_AUTO_VERIFY", "0").lower() in {"1", "true", "yes"}


settings = Settings()
