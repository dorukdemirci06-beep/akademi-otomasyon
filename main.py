import os
import hmac
# Force uvicorn reload
from datetime import datetime, timedelta
from typing import List, Optional
from pydantic import BaseModel
from fastapi import FastAPI, Depends, HTTPException, status, Query, Body, Request, BackgroundTasks, Header
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import or_, text
from sqlalchemy.orm import Session, joinedload
import jwt
from passlib.context import CryptContext
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from config import settings
from database import engine, SessionLocal
import models
import schemas
from services.whatsapp_service import send_whatsapp_message
from services.backup_service import backup_all_to_sheets
# APScheduler importu run_scheduler.py dosyasına taşındı.


# Veritabanı tabloları ve migrasyonlar artık init_db.py üzerinden yönetiliyor.

import bcrypt

# Password Hashing Setup (Native Bcrypt)
def hash_password(password: str) -> str:
    if not password:
        password = ""
    pwd_bytes = password.encode('utf-8')[:72]
    return bcrypt.hashpw(pwd_bytes, bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password:
        return False
    try:
        pwd_bytes = (plain_password or "").encode('utf-8')[:72]
        return bcrypt.checkpw(pwd_bytes, hashed_password.encode('utf-8'))
    except Exception:
        return False

# JWT Setup
security_scheme = HTTPBearer(auto_error=False)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def create_refresh_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

# auto_migrate() ve seed_initial_user() fonksiyonları init_db.py dosyasına taşındı.

from logger import get_logger
from fastapi.responses import JSONResponse
import traceback

from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

app_logger = get_logger("main")

limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="Akademi Otomasyonu API")

# Gerçek IP Adresi Çözümlemesi (Nginx / Cloudflare arkasında çalışırken Rate Limit hatasını önler)
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    app_logger.error(f"Global Hata: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": f"Hata: {str(exc)}"},
    )

# CORS Middleware ile dinamik ALLOWED_ORIGINS allow-list
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Setup-Pin"],
)

# Veritabanı oturum yönetimi (Session)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def verify_setup_pin(x_setup_pin: Optional[str] = Header(None, alias="X-Setup-Pin")) -> str:
    expected = (settings.SETUP_PIN or "").strip()
    provided = (x_setup_pin or "").strip()
    if not expected or not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kurulum yetkili şifresi hatalı veya eksik."
        )
    return provided


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db)
) -> models.Kullanici:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Oturum açmanız gerekmektedir (Token bulunamadı).",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = credentials.credentials
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        
        # Sadece access_token'lar kabul edilir
        if payload.get("type") and payload.get("type") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Geçersiz yetkilendirme token tipi.",
                headers={"WWW-Authenticate": "Bearer"},
            )
            
        username: str = payload.get("sub")
        token_akademi: Optional[str] = payload.get("akademi_adi")
        if username is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Geçersiz yetkilendirme token'ı.",
                headers={"WWW-Authenticate": "Bearer"},
            )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz veya süresi dolmuş oturum token'ı.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == username).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı bulunamadı.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if (user.kullanici_adi or "").lower() != "doruk":
        active_maint = db.query(models.Akademi).filter(models.Akademi.is_maintenance_mode == True).first()
        if active_maint:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "is_maintenance_mode": True,
                    "maintenance_message": getattr(active_maint, "maintenance_message", None) or "Sistemimizde bakım ve güncelleme çalışmaları yapılmaktadır. Kısa süre sonra tekrar hizmetinizde olacağız.",
                    "maintenance_end_time": getattr(active_maint, "maintenance_end_time", None) or ""
                }
            )
    if token_akademi:
        db.expunge(user)
        user.akademi_adi = token_akademi
    return user


from fastapi.responses import FileResponse

@app.on_event("startup")
def ensure_schema_columns():
    try:
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS meslek VARCHAR;"))
            if engine.dialect.name == "sqlite":
                ogr_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(ogrenciler)")).fetchall()]
                for col_name in ("notlar", "diger_isim", "diger_yakinlik", "diger_tc", "diger_telefon", "diger_eposta", "diger_meslek"):
                    if col_name not in ogr_cols:
                        conn.execute(text(f"ALTER TABLE ogrenciler ADD COLUMN {col_name} VARCHAR;"))
            else:
                for col_name in ("notlar", "diger_isim", "diger_yakinlik", "diger_tc", "diger_telefon", "diger_eposta", "diger_meslek"):
                    conn.execute(text(f"ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS {col_name} VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS dogum_tarihi VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS birincil_veli VARCHAR DEFAULT 'Kendisi';"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS ogrenci_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS veli_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS dogum_tarihi VARCHAR;"))
            models.Base.metadata.create_all(bind=engine)
            if engine.dialect.name == "sqlite":
                cols_info = [row[1] for row in conn.execute(text("PRAGMA table_info(sinif_kategorileri)")).fetchall()]
                if "ders_tipi" not in cols_info:
                    conn.execute(text("ALTER TABLE sinif_kategorileri ADD COLUMN ders_tipi VARCHAR DEFAULT 'Grup';"))
            else:
                conn.execute(text("ALTER TABLE sinif_kategorileri ADD COLUMN IF NOT EXISTS ders_tipi VARCHAR DEFAULT 'Grup';"))
            conn.execute(text("UPDATE sinif_kategorileri SET ders_tipi = 'Grup' WHERE ders_tipi IS NULL OR TRIM(ders_tipi) = '';"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS kategori VARCHAR;"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS ogretmen_adi VARCHAR;"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS derslik_id INTEGER;"))
            if engine.dialect.name == "sqlite":
                os_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(ogrenci_sinif)")).fetchall()]
                if "burslu" not in os_cols:
                    conn.execute(text("ALTER TABLE ogrenci_sinif ADD COLUMN burslu BOOLEAN DEFAULT 0;"))
                if "durum" not in os_cols:
                    conn.execute(text("ALTER TABLE ogrenci_sinif ADD COLUMN durum VARCHAR DEFAULT 'Aktif';"))
                conn.execute(text("UPDATE ogrenci_sinif SET burslu = 0 WHERE burslu IS NULL;"))
                conn.execute(text("UPDATE ogrenci_sinif SET durum = 'Aktif' WHERE durum IS NULL OR TRIM(durum) = '';"))
                s_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(siniflar)")).fetchall()]
                if "silindi" not in s_cols:
                    conn.execute(text("ALTER TABLE siniflar ADD COLUMN silindi BOOLEAN DEFAULT 0;"))
                conn.execute(text("UPDATE siniflar SET silindi = 0 WHERE silindi IS NULL;"))
            else:
                conn.execute(text("ALTER TABLE ogrenci_sinif ADD COLUMN IF NOT EXISTS burslu BOOLEAN DEFAULT FALSE;"))
                conn.execute(text("ALTER TABLE ogrenci_sinif ADD COLUMN IF NOT EXISTS durum VARCHAR DEFAULT 'Aktif';"))
                conn.execute(text("UPDATE ogrenci_sinif SET burslu = FALSE WHERE burslu IS NULL;"))
                conn.execute(text("UPDATE ogrenci_sinif SET durum = 'Aktif' WHERE durum IS NULL OR TRIM(durum) = '';"))
                conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS silindi BOOLEAN DEFAULT FALSE;"))
                conn.execute(text("UPDATE siniflar SET silindi = FALSE WHERE silindi IS NULL;"))
            conn.execute(text("UPDATE odemeler SET akademi_adi = ogrenciler.akademi_adi FROM ogrenciler WHERE odemeler.ogrenci_id = ogrenciler.id AND odemeler.akademi_adi IS DISTINCT FROM ogrenciler.akademi_adi;"))
            conn.execute(text("""
                INSERT INTO odemeler (ogrenci_id, tutar, tarih, odeme_yontemi, odeme_turu, durum, odeme_periyodu, taksit_sayisi, taksit_no, aciklama, akademi_adi)
                SELECT o.id, o.bakiye, COALESCE(o.kayit_tarihi, NOW()), 'Nakit', 'Kurs Ücreti', 'Ödendi', 'Aylık', 1, 1, 'Kurs Ücreti Tahsilatı', COALESCE(o.akademi_adi, 'Test1')
                FROM ogrenciler o
                WHERE o.bakiye > 0
                  AND NOT EXISTS (SELECT 1 FROM odemeler od WHERE od.ogrenci_id = o.id);
            """))
            conn.commit()
    except Exception as e:
        app_logger.warning(f"Startup schema check warning: {e}")
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        if not getattr(app.state, "backup_scheduler_started", False):
            bg_scheduler = BackgroundScheduler()
            bg_scheduler.add_job(backup_all_to_sheets, "cron", hour=3, minute=0)
            bg_scheduler.start()
            app.state.backup_scheduler_started = True
            app_logger.info("Background scheduler started for daily 03:00 Google Sheets backup.")
    except Exception as e:
        app_logger.warning(f"Background scheduler warning: {e}")


def get_effective_student_phone(ogrenci: models.Ogrenci) -> Optional[str]:
    if not ogrenci:
        return None
    birincil = (getattr(ogrenci, "birincil_veli", None) or "Kendisi").strip()
    if birincil == "Anne" and ogrenci.anne_telefon and ogrenci.anne_telefon.strip():
        return ogrenci.anne_telefon.strip()
    if birincil == "Baba" and ogrenci.baba_telefon and ogrenci.baba_telefon.strip():
        return ogrenci.baba_telefon.strip()
    if birincil == "Diğer" and getattr(ogrenci, "diger_telefon", None) and ogrenci.diger_telefon.strip():
        return ogrenci.diger_telefon.strip()
    for tel in (ogrenci.telefon, ogrenci.anne_telefon, ogrenci.baba_telefon, getattr(ogrenci, "diger_telefon", None)):
        if tel and tel.strip():
            return tel.strip()
    return None

dist_path = os.path.join(os.path.dirname(__file__), "frontend", "dist")
assets_path = os.path.join(dist_path, "assets")
if os.path.exists(assets_path):
    app.mount("/assets", StaticFiles(directory=assets_path), name="assets")

@app.get("/sw.js")
@app.get("/registerSW.js")
@app.get("/manifest.webmanifest")
@app.get("/manifest.json")
@app.get("/icon-192x192.png")
@app.get("/icon-512x512.png")
def serve_pwa_root_files(request: Request):
    filename = request.url.path.lstrip("/")
    file_path = os.path.join(dist_path, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
    raise HTTPException(status_code=404, detail="File not found")

@app.get("/workbox-{rest:path}")
def serve_workbox_file(rest: str):
    file_path = os.path.join(dist_path, f"workbox-{rest}")
    if os.path.exists(file_path):
        return FileResponse(file_path, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
    raise HTTPException(status_code=404, detail="File not found")

@app.get("/")
@app.get("/login", response_class=HTMLResponse)
@app.get("/dashboard", response_class=HTMLResponse)
@app.get("/kayit", response_class=HTMLResponse)
@app.get("/on-kayit", response_class=HTMLResponse)
@app.get("/yoklama", response_class=HTMLResponse)
@app.get("/finans", response_class=HTMLResponse)
@app.get("/kullanicilar", response_class=HTMLResponse)
@app.get("/siniflar", response_class=HTMLResponse)
@app.get("/ayarlar", response_class=HTMLResponse)
@app.get("/kilavuz", response_class=HTMLResponse)
@app.get("/gecmis-sezonlar", response_class=HTMLResponse)
def get_dashboard():
    dist_index = os.path.join(dist_path, "index.html")
    if os.path.exists(dist_index):
        with open(dist_index, "r", encoding="utf-8") as f:
            return HTMLResponse(f.read(), headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
    dashboard_path = os.path.join(os.path.dirname(__file__), "dashboard.html")
    if os.path.exists(dashboard_path):
        with open(dashboard_path, "r", encoding="utf-8") as f:
            return HTMLResponse(f.read())
    # Render.com Healthcheck'i için 200 dönmelidir (Frontend Hostinger'da barındırıldığı için dosyanın olmaması normaldir)
    return HTMLResponse("<h2>Akademi Otomasyonu API Sunucusu Aktif. Arayuz Hostinger uzerinde calismaktadir.</h2>", status_code=200)


# ==================== ÖĞRENCİ ENDPOINTLERİ ====================
@app.post("/ogrenciler/", response_model=schemas.OgrenciResponse, status_code=status.HTTP_201_CREATED)
def create_ogrenci(
    background_tasks: BackgroundTasks,
    ogrenci: schemas.OgrenciCreate = Depends(), 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    # Boş veya sadece boşluktan oluşan metin alanlarını temizleme
    telefon = ogrenci.telefon.strip() if ogrenci.telefon and ogrenci.telefon.strip() else None
    eposta = ogrenci.eposta.strip() if ogrenci.eposta and ogrenci.eposta.strip() else None
    tc = ogrenci.tc.strip() if ogrenci.tc and ogrenci.tc.strip() else None
    adres = ogrenci.adres.strip() if ogrenci.adres and ogrenci.adres.strip() else None
    meslek = ogrenci.meslek.strip() if getattr(ogrenci, "meslek", None) and ogrenci.meslek.strip() else None
    notlar = ogrenci.notlar.strip() if getattr(ogrenci, "notlar", None) and ogrenci.notlar.strip() else None

    anne_isim = ogrenci.anne_isim.strip() if ogrenci.anne_isim and ogrenci.anne_isim.strip() else None
    anne_tc = ogrenci.anne_tc.strip() if ogrenci.anne_tc and ogrenci.anne_tc.strip() else None
    anne_telefon = ogrenci.anne_telefon.strip() if ogrenci.anne_telefon and ogrenci.anne_telefon.strip() else None
    anne_eposta = ogrenci.anne_eposta.strip() if ogrenci.anne_eposta and ogrenci.anne_eposta.strip() else None
    anne_meslek = ogrenci.anne_meslek.strip() if ogrenci.anne_meslek and ogrenci.anne_meslek.strip() else None
    
    dogum_tarihi = ogrenci.dogum_tarihi.strip() if ogrenci.dogum_tarihi and ogrenci.dogum_tarihi.strip() else None

    baba_isim = ogrenci.baba_isim.strip() if ogrenci.baba_isim and ogrenci.baba_isim.strip() else None
    baba_tc = ogrenci.baba_tc.strip() if ogrenci.baba_tc and ogrenci.baba_tc.strip() else None
    baba_telefon = ogrenci.baba_telefon.strip() if ogrenci.baba_telefon and ogrenci.baba_telefon.strip() else None
    baba_eposta = ogrenci.baba_eposta.strip() if ogrenci.baba_eposta and ogrenci.baba_eposta.strip() else None
    baba_meslek = ogrenci.baba_meslek.strip() if ogrenci.baba_meslek and ogrenci.baba_meslek.strip() else None

    diger_isim = ogrenci.diger_isim.strip() if getattr(ogrenci, "diger_isim", None) and ogrenci.diger_isim.strip() else None
    diger_yakinlik = ogrenci.diger_yakinlik.strip() if getattr(ogrenci, "diger_yakinlik", None) and ogrenci.diger_yakinlik.strip() else None
    diger_tc = ogrenci.diger_tc.strip() if getattr(ogrenci, "diger_tc", None) and ogrenci.diger_tc.strip() else None
    diger_telefon = ogrenci.diger_telefon.strip() if getattr(ogrenci, "diger_telefon", None) and ogrenci.diger_telefon.strip() else None
    diger_eposta = ogrenci.diger_eposta.strip() if getattr(ogrenci, "diger_eposta", None) and ogrenci.diger_eposta.strip() else None
    diger_meslek = ogrenci.diger_meslek.strip() if getattr(ogrenci, "diger_meslek", None) and ogrenci.diger_meslek.strip() else None

    # Sınıf kontrolü (seçilen var olan sınıfı veritabanında bul)
    aktif_akademi = current_user.akademi_adi or "Test1"
    sinif_adi = ogrenci.sinif_adi.strip() if ogrenci.sinif_adi and ogrenci.sinif_adi.strip() else None
    db_sinif = None
    if sinif_adi:
        db_sinif = db.query(models.Sinif).filter(
            models.Sinif.sinif_adi == sinif_adi,
            models.Sinif.akademi_adi == aktif_akademi,
            or_(models.Sinif.silindi == False, models.Sinif.silindi == None)
        ).first()


    # Yeni öğrenci nesnesini oluştur ve ekle
    yeni_ogrenci = models.Ogrenci(
        isim=ogrenci.isim,
        soyisim=ogrenci.soyisim,
        tc=tc,
        telefon=telefon,
        eposta=eposta,
        adres=adres,
        meslek=meslek,
        notlar=notlar,
        anne_isim=anne_isim,
        anne_tc=anne_tc,
        anne_telefon=anne_telefon,
        anne_eposta=anne_eposta,
        anne_meslek=anne_meslek,
        baba_isim=baba_isim,
        baba_tc=baba_tc,
        baba_telefon=baba_telefon,
        baba_eposta=baba_eposta,
        baba_meslek=baba_meslek,
        diger_isim=diger_isim,
        diger_yakinlik=diger_yakinlik,
        diger_tc=diger_tc,
        diger_telefon=diger_telefon,
        diger_eposta=diger_eposta,
        diger_meslek=diger_meslek,
        birincil_veli=ogrenci.birincil_veli or "Kendisi",
        dogum_tarihi=dogum_tarihi,
        bakiye=ogrenci.bakiye,
        durum=ogrenci.durum or "Aktif",
        akademi_adi=aktif_akademi
    )
    db.add(yeni_ogrenci)
    try:
        db.commit()
        db.refresh(yeni_ogrenci)
    except Exception as e:
        db.rollback()
        err_msg = str(e)

        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Veritabanı Hatası: {err_msg}")

    # Sınıf seçildiyse OgrenciSinif tablosuna ders hakkı 0 olacak şekilde ilişkisini ekle
    if db_sinif:
        ogrenci_sinif = models.OgrenciSinif(
            ogrenci_id=yeni_ogrenci.id,
            sinif_id=db_sinif.id,
            kalan_ders_hakki=0
        )
        db.add(ogrenci_sinif)
        try:
            db.commit()
        except Exception:
            db.rollback()

    # 2. Kurumun "msg_kayit" şablonu varsa ve açıksa whatsapp mesajı gönder
    iletisim_tel = get_effective_student_phone(yeni_ogrenci)
    if iletisim_tel:
        akademi_record = db.query(models.Akademi).filter(models.Akademi.name == (current_user.akademi_adi or "Test1")).first()
        if akademi_record and akademi_record.msg_kayit and akademi_record.is_msg_kayit_active:
            try:
                akademi_adi_str = current_user.akademi_adi or "Akademi"
                mesaj = akademi_record.msg_kayit.format(
                    isim=yeni_ogrenci.isim, 
                    soyisim=yeni_ogrenci.soyisim, 
                    akademi_adi=akademi_adi_str
                )
                background_tasks.add_task(
                    send_whatsapp_message, 
                    iletisim_tel, 
                    mesaj,
                    akademi_record.whatsapp_provider,
                    akademi_record.whatsapp_api_key,
                    akademi_record.whatsapp_phone_number
                )
            except Exception:
                pass

    return yeni_ogrenci


@app.put("/ogrenciler/{ogrenci_id}", response_model=schemas.OgrenciResponse)
def update_ogrenci(
    ogrenci_id: int,
    ogrenci_update: schemas.OgrenciUpdate = Body(...),
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ogrenci = db.query(models.Ogrenci).filter(
        models.Ogrenci.id == ogrenci_id,
        (models.Ogrenci.akademi_adi == current_user.akademi_adi) if current_user.akademi_adi else True
    ).first()
    
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı")

    update_data = ogrenci_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(ogrenci, key, value)
        
    db.commit()
    db.refresh(ogrenci)
    return ogrenci


@app.get("/ogrenciler/", response_model=List[schemas.OgrenciResponse])
def get_ogrenciler(
    durum: Optional[str] = Query(None), 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Ogrenci).options(
        joinedload(models.Ogrenci.odemeler),
        joinedload(models.Ogrenci.siniflar).joinedload(models.OgrenciSinif.sinif)
    )
    if current_user.akademi_adi:
        query = query.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    if durum:
        query = query.filter(models.Ogrenci.durum == durum)
    ogrenciler = query.all()
    return [schemas.OgrenciResponse.model_validate(o) for o in ogrenciler]


@app.put("/ogrenciler/{ogrenci_id}/durum", response_model=schemas.OgrenciResponse)
def update_ogrenci_durum(
    ogrenci_id: int,
    durum: Optional[str] = Query(None),
    durum_data: Optional[schemas.OnKayitDurumUpdate] = None,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    target_durum = durum
    if not target_durum and durum_data and durum_data.durum:
        target_durum = durum_data.durum
    if not target_durum:
        target_durum = "Pasif"

    q = db.query(models.Ogrenci).filter(models.Ogrenci.id == ogrenci_id)
    if current_user.akademi_adi:
        q = q.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    ogrenci = q.first()
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı.")

    ogrenci.durum = target_durum
    db.commit()
    db.refresh(ogrenci)
    return ogrenci


@app.get("/ogrenciler/ara", response_model=List[schemas.OgrenciResponse])
def ara_ogrenci(
    q: str = Query(..., description="İsim, soyisim, TC veya telefon ile arama yapın"), 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    search_term = f"%{q.strip()}%"
    query = db.query(models.Ogrenci)
    if current_user.akademi_adi:
        query = query.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    results = query.filter(
        or_(
            models.Ogrenci.isim.ilike(search_term),
            models.Ogrenci.soyisim.ilike(search_term),
            models.Ogrenci.telefon.ilike(search_term),
            models.Ogrenci.anne_isim.ilike(search_term),
            models.Ogrenci.baba_isim.ilike(search_term)
        )
    ).all()
    return results


@app.get("/ogrenciler/{ogrenci_id}", response_model=schemas.OgrenciResponse)
def get_ogrenci_by_id(
    ogrenci_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    q = db.query(models.Ogrenci).filter(models.Ogrenci.id == ogrenci_id)
    if current_user.akademi_adi:
        q = q.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    ogrenci = q.first()
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı.")
    return ogrenci


@app.delete("/ogrenciler/{ogrenci_id}", status_code=status.HTTP_200_OK)
def delete_ogrenci(
    ogrenci_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    q = db.query(models.Ogrenci).filter(models.Ogrenci.id == ogrenci_id)
    if current_user.akademi_adi:
        q = q.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    ogrenci = q.first()
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı.")

    # İlişkili kayıtları temizle
    db.query(models.OgrenciSinif).filter(models.OgrenciSinif.ogrenci_id == ogrenci_id).delete()
    db.query(models.Odeme).filter(models.Odeme.ogrenci_id == ogrenci_id).delete()
    db.query(models.Yoklama).filter(models.Yoklama.ogrenci_id == ogrenci_id).delete()

    db.delete(ogrenci)
    db.commit()
    return {"mesaj": "Öğrenci başarıyla silindi."}


@app.get("/ogrenciler/{ogrenci_id}/siniflar/", response_model=List[schemas.OgrenciSinifResponse])
def get_ogrenci_siniflar(
    ogrenci_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    q = db.query(models.Ogrenci).filter(models.Ogrenci.id == ogrenci_id)
    if current_user.akademi_adi:
        q = q.filter(models.Ogrenci.akademi_adi == current_user.akademi_adi)
    ogrenci = q.first()
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı.")

    ogrenci_siniflar = db.query(models.OgrenciSinif).options(joinedload(models.OgrenciSinif.sinif)).filter(models.OgrenciSinif.ogrenci_id == ogrenci_id).all()
    
    res = []
    for item in ogrenci_siniflar:
        sinif_adi = item.sinif.sinif_adi if item.sinif else None
        res.append(schemas.OgrenciSinifResponse(
            id=item.id,
            ogrenci_id=item.ogrenci_id,
            sinif_id=item.sinif_id,
            kalan_ders_hakki=item.kalan_ders_hakki,
            burslu=bool(item.burslu),
            durum=item.durum or "Aktif",
            sinif_adi=sinif_adi
        ))
    return res


# ==================== ÖĞRENCİ-SINIF (ÇOKLU DERS/KURS KAYDI) ====================
@app.post("/ogrenci-sinif/", response_model=schemas.OgrenciSinifResponse, status_code=status.HTTP_201_CREATED)
def kaydet_ogrenci_sinif(
    data: schemas.OgrenciSinifCreate = Depends(), 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    # Öğrenci var mı kontrol et
    ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == data.ogrenci_id).first()
    if not ogrenci:
        raise HTTPException(status_code=404, detail="Öğrenci bulunamadı.")

    # Sınıfı bul veya oluştur
    db_sinif = None
    if data.sinif_id:
        db_sinif = db.query(models.Sinif).filter(models.Sinif.id == data.sinif_id).first()
        if not db_sinif:
            raise HTTPException(status_code=404, detail="Belirtilen sınıf ID bulunamadı.")
    elif data.sinif_adi and data.sinif_adi.strip():
        sinif_name = data.sinif_adi.strip()
        aktif_akademi = current_user.akademi_adi or ogrenci.akademi_adi or "Test1"
        db_sinif = db.query(models.Sinif).filter(
            models.Sinif.sinif_adi == sinif_name,
            models.Sinif.akademi_adi == aktif_akademi,
            or_(models.Sinif.silindi == False, models.Sinif.silindi == None)
        ).first()
        if not db_sinif:
            db_sinif = models.Sinif(sinif_adi=sinif_name, kapasite=20, akademi_adi=aktif_akademi)
            db.add(db_sinif)
            db.commit()
            db.refresh(db_sinif)
    else:
        raise HTTPException(status_code=400, detail="Lütfen bir sınıf ID'si veya sınıf adı giriniz.")

    # Öğrencinin bu sınıfa kaydı var mı bak
    ogrenci_sinif = db.query(models.OgrenciSinif).filter(
        models.OgrenciSinif.ogrenci_id == ogrenci.id,
        models.OgrenciSinif.sinif_id == db_sinif.id
    ).first()

    if not ogrenci_sinif:
        ogrenci_sinif = models.OgrenciSinif(
            ogrenci_id=ogrenci.id,
            sinif_id=db_sinif.id,
            kalan_ders_hakki=data.kalan_ders_hakki,
            durum="Aktif"
        )
        db.add(ogrenci_sinif)
    else:
        ogrenci_sinif.durum = "Aktif"
        ogrenci_sinif.kalan_ders_hakki += data.kalan_ders_hakki

    db.commit()
    db.refresh(ogrenci_sinif)

    return schemas.OgrenciSinifResponse(
        id=ogrenci_sinif.id,
        ogrenci_id=ogrenci_sinif.ogrenci_id,
        sinif_id=ogrenci_sinif.sinif_id,
        kalan_ders_hakki=ogrenci_sinif.kalan_ders_hakki,
        burslu=bool(ogrenci_sinif.burslu),
        durum=ogrenci_sinif.durum or "Aktif",
        sinif_adi=db_sinif.sinif_adi
    )

@app.put("/ogrenci-sinif/{id}/burs", response_model=schemas.OgrenciSinifResponse)
def update_ogrenci_sinif_burs(
    id: int,
    body: schemas.OgrenciSinifBursUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    rec = db.query(models.OgrenciSinif).options(
        joinedload(models.OgrenciSinif.sinif),
        joinedload(models.OgrenciSinif.ogrenci)
    ).filter(models.OgrenciSinif.id == id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Öğrenci ders kaydı bulunamadı.")
    rec_ak = (rec.ogrenci.akademi_adi if rec.ogrenci else None) or (rec.sinif.akademi_adi if rec.sinif else None)
    if current_user.akademi_adi and rec_ak and rec_ak != current_user.akademi_adi:
        raise HTTPException(status_code=404, detail="Öğrenci ders kaydı bulunamadı.")
    rec.burslu = bool(body.burslu)
    db.commit()
    db.refresh(rec)
    return schemas.OgrenciSinifResponse(
        id=rec.id,
        ogrenci_id=rec.ogrenci_id,
        sinif_id=rec.sinif_id,
        kalan_ders_hakki=rec.kalan_ders_hakki,
        burslu=bool(rec.burslu),
        durum=rec.durum or "Aktif",
        sinif_adi=rec.sinif.sinif_adi if rec.sinif else None
    )

@app.delete("/ogrenci-sinif/{id}", status_code=status.HTTP_200_OK)
def delete_ogrenci_sinif(
    id: int,
    permanent: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    rec = db.query(models.OgrenciSinif).filter(models.OgrenciSinif.id == id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Öğrenci ders kaydı bulunamadı.")
    if not permanent and (rec.durum or "Aktif") != "Pasif":
        rec.durum = "Pasif"
        db.commit()
        return {"mesaj": "Öğrenci derste pasife alındı.", "durum": "Pasif"}
    db.delete(rec)
    db.commit()
    return {"mesaj": "Öğrenci ders kaydı kalıcı olarak silindi.", "durum": "Silindi"}


# ==================== SINIF KATEGORİ (DAL) ENDPOINTLERİ ====================
def normalize_ders_tipi(val: Optional[str]) -> str:
    raw = (val or "").strip().lower()
    if raw.startswith("özel") or raw.startswith("ozel"):
        return "Özel"
    return "Grup"


def get_kategori_tip_map(db: Session, akademi_adi: Optional[str]) -> dict:
    q = db.query(models.SinifKategori)
    if akademi_adi:
        q = q.filter(models.SinifKategori.akademi_adi == akademi_adi)
    return {
        (k.ad or "").strip().lower(): normalize_ders_tipi(getattr(k, "ders_tipi", "Grup"))
        for k in q.all()
        if k.ad
    }


def get_sinif_ogrenci_isimleri(sinif_obj) -> List[str]:
    if not sinif_obj:
        return []
    rels = getattr(sinif_obj, "ogrenciler", None) or []
    aktif_names = []
    all_names = []
    for rel in rels:
        if (getattr(rel, "durum", None) or "Aktif") == "Pasif":
            continue
        ogr = getattr(rel, "ogrenci", None)
        if not ogr:
            continue
        full_name = f"{(ogr.isim or '').strip()} {(ogr.soyisim or '').strip()}".strip()
        if not full_name:
            continue
        if full_name not in all_names:
            all_names.append(full_name)
        if (getattr(ogr, "durum", None) or "Aktif") != "Pasif" and full_name not in aktif_names:
            aktif_names.append(full_name)
    return aktif_names if aktif_names else all_names


def format_ozel_ders_label(ogrenci_isimleri: List[str], kategori: Optional[str], fallback_sinif_adi: str) -> str:
    if not ogrenci_isimleri:
        return fallback_sinif_adi
    isim_str = ", ".join(ogrenci_isimleri)
    kat_label = (kategori or "").strip()
    if not kat_label:
        return f"{isim_str} Özel Ders"
    kat_lower = kat_label.lower()
    if kat_lower.endswith("özel ders") or kat_lower.endswith("ozel ders"):
        return f"{isim_str} {kat_label}"
    if kat_lower.endswith("özel") or kat_lower.endswith("ozel"):
        return f"{isim_str} {kat_label} Ders"
    return f"{isim_str} {kat_label} Özel Ders"


def compute_sinif_gorunen_ad(sinif_adi: str, kategori: Optional[str], ders_tipi: str, ogrenci_isimleri: List[str]) -> str:
    if normalize_ders_tipi(ders_tipi) == "Özel":
        return format_ozel_ders_label(ogrenci_isimleri, kategori, sinif_adi)
    return sinif_adi


def yoklama_deducts_credit(durum: Optional[str], is_ozel: bool) -> bool:
    if is_ozel and (durum or "").strip().lower() in ("mazeret", "mazeretli", "ertelendi"):
        return False
    return True


@app.get("/sinif-kategorileri/", response_model=List[schemas.SinifKategoriResponse])
def get_sinif_kategorileri(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ak_name = current_user.akademi_adi or "Test1"
    kategoriler = db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == ak_name).order_by(models.SinifKategori.id.asc()).all()
    existing_names = {k.ad.strip().lower() for k in kategoriler if k.ad}

    # Mevcut sınıflarda yazılı olup tabloda olmayan kategorileri de otomatik senkronize et
    sinif_kats = db.query(models.Sinif.kategori).filter(
        models.Sinif.akademi_adi == ak_name,
        models.Sinif.kategori != None
    ).distinct().all()
    added_any = False
    for (kat_val,) in sinif_kats:
        if kat_val and kat_val.strip() and kat_val.strip().lower() not in existing_names:
            yeni_k = models.SinifKategori(ad=kat_val.strip(), ders_tipi="Grup", akademi_adi=ak_name)
            db.add(yeni_k)
            existing_names.add(kat_val.strip().lower())
            added_any = True
    if added_any:
        db.commit()
        kategoriler = db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == ak_name).order_by(models.SinifKategori.id.asc()).all()
    return kategoriler


@app.post("/sinif-kategorileri/", response_model=schemas.SinifKategoriResponse, status_code=status.HTTP_201_CREATED)
def create_sinif_kategori(
    item: schemas.SinifKategoriCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ad_clean = (item.ad or "").strip()
    if not ad_clean:
        raise HTTPException(status_code=400, detail="Kategori / Dal adı boş olamaz.")
    tip_clean = normalize_ders_tipi(item.ders_tipi)
    ak_name = current_user.akademi_adi or "Test1"
    mevcut = db.query(models.SinifKategori).filter(
        models.SinifKategori.akademi_adi == ak_name,
        models.SinifKategori.ad.ilike(ad_clean)
    ).first()
    if mevcut:
        return mevcut
    yeni = models.SinifKategori(ad=ad_clean, ders_tipi=tip_clean, akademi_adi=ak_name)
    db.add(yeni)
    db.commit()
    db.refresh(yeni)
    return yeni


@app.put("/sinif-kategorileri/{kategori_id}", response_model=schemas.SinifKategoriResponse)
def update_sinif_kategori(
    kategori_id: int,
    item: schemas.SinifKategoriUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ak_name = current_user.akademi_adi or "Test1"
    kat = db.query(models.SinifKategori).filter(
        models.SinifKategori.id == kategori_id,
        models.SinifKategori.akademi_adi == ak_name
    ).first()
    if not kat:
        raise HTTPException(status_code=404, detail="Kategori bulunamadı.")

    old_ad = kat.ad
    if item.ad is not None:
        ad_clean = item.ad.strip()
        if not ad_clean:
            raise HTTPException(status_code=400, detail="Kategori / Dal adı boş olamaz.")
        if ad_clean.lower() != (old_ad or "").strip().lower():
            duplicate = db.query(models.SinifKategori).filter(
                models.SinifKategori.akademi_adi == ak_name,
                models.SinifKategori.ad.ilike(ad_clean),
                models.SinifKategori.id != kategori_id
            ).first()
            if duplicate:
                raise HTTPException(status_code=400, detail="Bu isimde başka bir dal / kategori zaten mevcut.")
        kat.ad = ad_clean
        if old_ad and old_ad != ad_clean:
            db.query(models.Sinif).filter(
                models.Sinif.akademi_adi == ak_name,
                models.Sinif.kategori == old_ad
            ).update({models.Sinif.kategori: ad_clean}, synchronize_session=False)

    if item.ders_tipi is not None:
        kat.ders_tipi = normalize_ders_tipi(item.ders_tipi)

    db.commit()
    db.refresh(kat)
    return kat


@app.delete("/sinif-kategorileri/{kategori_id}", status_code=status.HTTP_200_OK)
def delete_sinif_kategori(
    kategori_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ak_name = current_user.akademi_adi or "Test1"
    kat = db.query(models.SinifKategori).filter(
        models.SinifKategori.id == kategori_id,
        models.SinifKategori.akademi_adi == ak_name
    ).first()
    if not kat:
        raise HTTPException(status_code=404, detail="Kategori bulunamadı.")
    db.query(models.Sinif).filter(
        models.Sinif.akademi_adi == ak_name,
        models.Sinif.kategori == kat.ad
    ).update({models.Sinif.kategori: None}, synchronize_session=False)
    db.delete(kat)
    db.commit()
    return {"mesaj": "Kategori silindi."}


# ==================== SINIF ENDPOINTLERİ ====================
@app.post("/siniflar/", response_model=schemas.SinifResponse, status_code=status.HTTP_201_CREATED)
def create_sinif(
    sinif_body: Optional[schemas.SinifCreate] = Body(None),
    sinif_adi: Optional[str] = Query(None),
    kategori: Optional[str] = Query(None),
    kapasite: Optional[int] = Query(20),
    gun: Optional[str] = Query(None),
    baslangic_saati: Optional[str] = Query(None),
    bitis_saati: Optional[str] = Query(None),
    ders_adi: Optional[str] = Query(None),
    ogretmen_adi: Optional[str] = Query(None),
    derslik_id: Optional[int] = Query(None),
    renk: Optional[str] = Query("indigo"),
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if sinif_body is not None:
        sinif = sinif_body
    else:
        if not sinif_adi:
            raise HTTPException(status_code=400, detail="Sınıf adı zorunludur.")
        sinif = schemas.SinifCreate(
            sinif_adi=sinif_adi,
            kategori=kategori,
            kapasite=kapasite or 20,
            gun=gun,
            baslangic_saati=baslangic_saati,
            bitis_saati=bitis_saati,
            ders_adi=ders_adi,
            ogretmen_adi=ogretmen_adi,
            derslik_id=derslik_id,
            renk=renk or "indigo"
        )

    # Oluşturulacak ders saati slotlarını hazırla (çoklu slot veya tekil alanlar)
    slots_to_create = []
    if getattr(sinif, "ders_programi_slots", None):
        for sl in sinif.ders_programi_slots:
            if sl.gun and sl.baslangic_saati and sl.bitis_saati:
                slots_to_create.append({
                    "gun": sl.gun.strip(),
                    "baslangic_saati": sl.baslangic_saati.strip(),
                    "bitis_saati": sl.bitis_saati.strip(),
                    "ders_adi": sl.ders_adi.strip() if sl.ders_adi and sl.ders_adi.strip() else None,
                    "ogretmen_adi": sl.ogretmen_adi.strip() if sl.ogretmen_adi and sl.ogretmen_adi.strip() else (sinif.ogretmen_adi.strip() if sinif.ogretmen_adi and sinif.ogretmen_adi.strip() else None),
                    "derslik_id": sl.derslik_id if sl.derslik_id is not None else sinif.derslik_id,
                    "renk": sl.renk or sinif.renk or "indigo"
                })
    elif sinif.gun and sinif.baslangic_saati and sinif.bitis_saati:
        slots_to_create.append({
            "gun": sinif.gun.strip(),
            "baslangic_saati": sinif.baslangic_saati.strip(),
            "bitis_saati": sinif.bitis_saati.strip(),
            "ders_adi": sinif.ders_adi.strip() if sinif.ders_adi and sinif.ders_adi.strip() else None,
            "ogretmen_adi": sinif.ogretmen_adi.strip() if sinif.ogretmen_adi and sinif.ogretmen_adi.strip() else None,
            "derslik_id": sinif.derslik_id,
            "renk": sinif.renk or "indigo"
        })

    # Tüm slotlar için derslik çakışması kontrolü (hem veritabanı hem kendi aralarında)
    for idx, sl in enumerate(slots_to_create):
        if sl["derslik_id"]:
            conflict = db.query(models.DersProgrami).filter(
                models.DersProgrami.derslik_id == sl["derslik_id"],
                models.DersProgrami.gun == sl["gun"],
                models.DersProgrami.baslangic_saati < sl["bitis_saati"],
                models.DersProgrami.bitis_saati > sl["baslangic_saati"]
            ).first()
            if conflict:
                conflict_sinif = conflict.sinif.sinif_adi if conflict.sinif else "Bilinmeyen Sınıf"
                raise HTTPException(
                    status_code=400,
                    detail=f"Çakışma! Bu derslik {conflict.gun} günü {conflict.baslangic_saati}-{conflict.bitis_saati} saatleri arasında '{conflict_sinif}' sınıfına ayrılmıştır."
                )
            for other in slots_to_create[idx + 1:]:
                if other["derslik_id"] == sl["derslik_id"] and other["gun"] == sl["gun"] and sl["baslangic_saati"] < other["bitis_saati"] and sl["bitis_saati"] > other["baslangic_saati"]:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Çakışma! Aynı derslik için {sl['gun']} günü çakışan iki ders saati girdiniz."
                    )

    kat_clean = sinif.kategori.strip() if getattr(sinif, "kategori", None) and sinif.kategori.strip() else None
    db_sinif = models.Sinif(
        sinif_adi=sinif.sinif_adi.strip(),
        kategori=kat_clean,
        kapasite=sinif.kapasite or 20,
        ogretmen_adi=sinif.ogretmen_adi.strip() if sinif.ogretmen_adi and sinif.ogretmen_adi.strip() else None,
        derslik_id=sinif.derslik_id,
        akademi_adi=current_user.akademi_adi or "Test1"
    )
    db.add(db_sinif)
    db.commit()
    db.refresh(db_sinif)

    # Eğer sınıf oluşturulurken başlangıç öğrencileri seçildiyse (özellikle özel derslerde) kaydet
    enrolled_names = []
    if getattr(sinif, "ogrenci_ids", None):
        ak_name = current_user.akademi_adi or "Test1"
        unique_ids = []
        for oid in sinif.ogrenci_ids:
            if oid is not None and int(oid) not in unique_ids:
                unique_ids.append(int(oid))
        if unique_ids:
            valid_students = db.query(models.Ogrenci).filter(
                models.Ogrenci.id.in_(unique_ids),
                models.Ogrenci.akademi_adi == ak_name
            ).all()
            valid_map = {o.id: o for o in valid_students}
            for oid in unique_ids:
                ogr = valid_map.get(oid)
                if ogr:
                    db.add(models.OgrenciSinif(
                        ogrenci_id=ogr.id,
                        sinif_id=db_sinif.id,
                        kalan_ders_hakki=0
                    ))
                    full_name = f"{(ogr.isim or '').strip()} {(ogr.soyisim or '').strip()}".strip()
                    if full_name:
                        enrolled_names.append(full_name)
            db.commit()

    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi or "Test1")
    ders_tipi = kat_tip_map.get((db_sinif.kategori or "").strip().lower(), "Grup")
    gorunen_ad = compute_sinif_gorunen_ad(db_sinif.sinif_adi, db_sinif.kategori, ders_tipi, enrolled_names)

    derslik_adi = db_sinif.derslik.ad if db_sinif.derslik else None
    ders_programi_list = []

    # Eğer sınıf oluşturulurken gün/saat slotları atandıysa tümünü oluştur
    if slots_to_create:
        slot_derslik_ids = {sl["derslik_id"] for sl in slots_to_create if sl["derslik_id"]}
        derslik_name_map = {}
        if slot_derslik_ids:
            for d_obj in db.query(models.Derslik).filter(models.Derslik.id.in_(slot_derslik_ids)).all():
                derslik_name_map[d_obj.id] = d_obj.ad

        created_dp_objs = []
        for sl in slots_to_create:
            yeni_ders = models.DersProgrami(
                sinif_id=db_sinif.id,
                gun=sl["gun"],
                baslangic_saati=sl["baslangic_saati"],
                bitis_saati=sl["bitis_saati"],
                ders_adi=sl["ders_adi"] or db_sinif.sinif_adi,
                ogretmen_adi=sl["ogretmen_adi"],
                derslik_id=sl["derslik_id"],
                renk=sl["renk"]
            )
            db.add(yeni_ders)
            created_dp_objs.append(yeni_ders)
        db.commit()

        for yeni_ders in created_dp_objs:
            db.refresh(yeni_ders)
            sl_derslik_adi = derslik_name_map.get(yeni_ders.derslik_id) if yeni_ders.derslik_id else None
            ders_programi_list.append(schemas.DersProgramiResponse(
                id=yeni_ders.id,
                sinif_id=yeni_ders.sinif_id,
                gun=yeni_ders.gun,
                baslangic_saati=yeni_ders.baslangic_saati,
                bitis_saati=yeni_ders.bitis_saati,
                ders_adi=yeni_ders.ders_adi,
                ogretmen_adi=yeni_ders.ogretmen_adi,
                derslik_id=yeni_ders.derslik_id,
                derslik_adi=sl_derslik_adi,
                renk=yeni_ders.renk,
                sinif_adi=db_sinif.sinif_adi,
                ders_tipi=ders_tipi,
                kategori=db_sinif.kategori,
                ogrenci_isimleri=enrolled_names,
                gorunen_ad=gorunen_ad
            ))

    return schemas.SinifResponse(
        id=db_sinif.id,
        sinif_adi=db_sinif.sinif_adi,
        kategori=db_sinif.kategori,
        kapasite=db_sinif.kapasite,
        ogretmen_adi=db_sinif.ogretmen_adi,
        derslik_id=db_sinif.derslik_id,
        derslik_adi=derslik_adi,
        ogrenci_sayisi=len(enrolled_names),
        ders_programi=ders_programi_list,
        ders_tipi=ders_tipi,
        ogrenci_isimleri=enrolled_names,
        gorunen_ad=gorunen_ad
    )


@app.get("/siniflar/", response_model=List[schemas.SinifResponse])
def get_siniflar(
    basic: bool = False,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Sinif).options(
        joinedload(models.Sinif.derslik),
        joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci),
        joinedload(models.Sinif.ders_programi).joinedload(models.DersProgrami.derslik)
    ).filter(or_(models.Sinif.silindi == False, models.Sinif.silindi == None))
    if current_user.akademi_adi:
        query = query.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    siniflar = query.all()
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)
    
    res = []
    for s in siniflar:
        count = sum(1 for rel in (s.ogrenciler or []) if (getattr(rel, "durum", None) or "Aktif") != "Pasif")
        ogrenci_isimleri = get_sinif_ogrenci_isimleri(s)
        ders_tipi = kat_tip_map.get((s.kategori or "").strip().lower(), "Grup")
        gorunen_ad = compute_sinif_gorunen_ad(s.sinif_adi, s.kategori, ders_tipi, ogrenci_isimleri)

        program_items = getattr(s, "ders_programi", None) or []
        prog_list = []
        for p in program_items:
            p_derslik_adi = p.derslik.ad if p.derslik else None
            prog_list.append(schemas.DersProgramiResponse(
                id=p.id,
                sinif_id=p.sinif_id,
                gun=p.gun,
                baslangic_saati=p.baslangic_saati,
                bitis_saati=p.bitis_saati,
                ders_adi=p.ders_adi,
                ogretmen_adi=p.ogretmen_adi,
                derslik_id=p.derslik_id,
                derslik_adi=p_derslik_adi,
                renk=p.renk or "indigo",
                sinif_adi=s.sinif_adi,
                ders_tipi=ders_tipi,
                kategori=s.kategori,
                ogrenci_isimleri=ogrenci_isimleri,
                gorunen_ad=gorunen_ad
            ))

        s_derslik_adi = s.derslik.ad if s.derslik else None
        res.append(schemas.SinifResponse(
            id=s.id,
            sinif_adi=s.sinif_adi,
            kategori=s.kategori,
            kapasite=s.kapasite,
            ogretmen_adi=s.ogretmen_adi,
            derslik_id=s.derslik_id,
            derslik_adi=s_derslik_adi,
            ogrenci_sayisi=count,
            ders_programi=prog_list,
            ders_tipi=ders_tipi,
            ogrenci_isimleri=ogrenci_isimleri,
            gorunen_ad=gorunen_ad
        ))
    return res


@app.put("/siniflar/{sinif_id}", response_model=schemas.SinifResponse)
def update_sinif(
    sinif_id: int,
    item: schemas.SinifUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    sinif_query = db.query(models.Sinif).options(
        joinedload(models.Sinif.derslik),
        joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci)
    ).filter(models.Sinif.id == sinif_id)
    if current_user.akademi_adi:
        sinif_query = sinif_query.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    sinif = sinif_query.first()
    if not sinif:
        raise HTTPException(status_code=404, detail="Sınıf bulunamadı.")

    update_data = item.model_dump(exclude_unset=True)
    if "sinif_adi" in update_data and update_data["sinif_adi"]:
        sinif.sinif_adi = update_data["sinif_adi"].strip()
    if "kategori" in update_data:
        sinif.kategori = update_data["kategori"].strip() if update_data["kategori"] and update_data["kategori"].strip() else None
    if "ogretmen_adi" in update_data:
        sinif.ogretmen_adi = update_data["ogretmen_adi"].strip() if update_data["ogretmen_adi"] and update_data["ogretmen_adi"].strip() else None
    if "derslik_id" in update_data:
        sinif.derslik_id = update_data["derslik_id"]
    if "kapasite" in update_data and update_data["kapasite"]:
        sinif.kapasite = update_data["kapasite"]

    count = sum(1 for rel in (sinif.ogrenciler or []) if (getattr(rel, "durum", None) or "Aktif") != "Pasif")
    ogrenci_isimleri = get_sinif_ogrenci_isimleri(sinif)
    s_derslik_adi = sinif.derslik.ad if sinif.derslik else None
    s_id = sinif.id
    s_adi = sinif.sinif_adi
    s_kat = sinif.kategori
    s_kap = sinif.kapasite
    s_ogr = sinif.ogretmen_adi
    s_did = sinif.derslik_id

    db.commit()
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)
    ders_tipi = kat_tip_map.get((s_kat or "").strip().lower(), "Grup")
    gorunen_ad = compute_sinif_gorunen_ad(s_adi, s_kat, ders_tipi, ogrenci_isimleri)

    return schemas.SinifResponse(
        id=s_id,
        sinif_adi=s_adi,
        kategori=s_kat,
        kapasite=s_kap,
        ogretmen_adi=s_ogr,
        derslik_id=s_did,
        derslik_adi=s_derslik_adi,
        ogrenci_sayisi=count,
        ders_programi=[],
        ders_tipi=ders_tipi,
        ogrenci_isimleri=ogrenci_isimleri,
        gorunen_ad=gorunen_ad
    )


@app.get("/siniflar/{sinif_id}/ogrenciler/")
def get_sinif_ogrencileri(
    sinif_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    q = db.query(models.Sinif).filter(models.Sinif.id == sinif_id)
    if current_user.akademi_adi:
        q = q.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    sinif = q.first()
    if not sinif:
        raise HTTPException(status_code=404, detail="Sınıf bulunamadı.")

    ogrenci_siniflar = db.query(models.OgrenciSinif).options(joinedload(models.OgrenciSinif.ogrenci)).filter(
        models.OgrenciSinif.sinif_id == sinif_id,
        or_(models.OgrenciSinif.durum == None, models.OgrenciSinif.durum != "Pasif")
    ).all()

    ogrenciler = []
    for item in ogrenci_siniflar:
        ogrenci = item.ogrenci
        if ogrenci:
            ogrenciler.append({
                "ogrenci_sinif_id": item.id,
                "ogrenci_id": ogrenci.id,
                "isim": ogrenci.isim,
                "soyisim": ogrenci.soyisim,
                "tc": ogrenci.tc,
                "telefon": ogrenci.telefon,
                "eposta": ogrenci.eposta,
                "anne_isim": ogrenci.anne_isim,
                "anne_telefon": ogrenci.anne_telefon,
                "baba_isim": ogrenci.baba_isim,
                "baba_telefon": ogrenci.baba_telefon,
                "kalan_ders_hakki": item.kalan_ders_hakki,
                "burslu": bool(item.burslu)
            })

    return {
        "sinif_id": sinif.id,
        "sinif_adi": sinif.sinif_adi,
        "ogrenci_sayisi": len(ogrenciler),
        "ogrenciler": ogrenciler
    }


@app.delete("/siniflar/{sinif_id}", status_code=status.HTTP_200_OK)
def delete_sinif(
    sinif_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    q = db.query(models.Sinif).filter(models.Sinif.id == sinif_id)
    if current_user.akademi_adi:
        q = q.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    sinif = q.first()
    if not sinif:
        raise HTTPException(status_code=404, detail="Sınıf bulunamadı.")

    # 1. Ders programı saatlerini kaldır (haftalık programdan ve aktif listeden düşsün)
    db.query(models.DersProgrami).filter(models.DersProgrami.sinif_id == sinif_id).delete()

    # 2. Bu sınıftaki tüm öğrencileri 'Pasif' yap (yoklama listesinde çıkmasın, Kayıtlar'da 'Pasif' görünsün)
    existing_os = db.query(models.OgrenciSinif).filter(models.OgrenciSinif.sinif_id == sinif_id).all()
    existing_oids = set()
    for os_rec in existing_os:
        os_rec.durum = "Pasif"
        existing_oids.add(os_rec.ogrenci_id)

    # 3. Sınıfta geçmiş yoklaması olup henüz OgrenciSinif kaydı olmayan öğrencileri de 'Pasif' olarak ekle
    yok_oids = {
        row[0] for row in db.query(models.Yoklama.ogrenci_id).filter(models.Yoklama.sinif_id == sinif_id).distinct().all()
        if row[0] is not None
    }
    for oid in yok_oids - existing_oids:
        db.add(models.OgrenciSinif(
            ogrenci_id=oid,
            sinif_id=sinif_id,
            kalan_ders_hakki=0,
            burslu=False,
            durum="Pasif"
        ))

    # 4. Geçmiş yoklama veya pasif öğrenci kaydı varsa sınıfı gizle (silindi=True); tamamen boşsa kalıcı sil
    if existing_os or yok_oids:
        sinif.silindi = True
    else:
        db.delete(sinif)
    db.commit()
    return {"mesaj": "Sınıf kaldırıldı ve ilgili öğrenciler bu derste pasife alındı."}


# ==================== ÖDEME (FİNANS) ENDPOINTLERİ ====================
@app.get("/odemeler/", response_model=List[schemas.OdemeResponse])
def get_odemeler(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Odeme).outerjoin(models.Odeme.ogrenci)
    if current_user.akademi_adi:
        query = query.filter(
            or_(
                models.Ogrenci.akademi_adi == current_user.akademi_adi,
                models.Odeme.akademi_adi == current_user.akademi_adi
            )
        )
    return query.order_by(models.Odeme.tarih.desc()).all()


@app.get("/odemeler-list/", response_model=List[schemas.OdemeResponse])
def get_odemeler_list(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Odeme).outerjoin(models.Odeme.ogrenci)
    if current_user.akademi_adi:
        query = query.filter(
            or_(
                models.Ogrenci.akademi_adi == current_user.akademi_adi,
                models.Odeme.akademi_adi == current_user.akademi_adi
            )
        )
    return query.order_by(models.Odeme.tarih.desc()).all()


@app.post("/odemeler/", response_model=schemas.OdemeResponse, status_code=status.HTTP_201_CREATED)
def create_odeme(
    odeme_body: Optional[schemas.OdemeCreate] = Body(None),
    ogrenci_id: Optional[int] = Query(None),
    tutar: Optional[float] = Query(None),
    odeme_yontemi: Optional[str] = Query("Nakit"),
    durum: Optional[str] = Query("Ödendi"),
    odeme_periyodu: Optional[str] = Query("Aylık"),
    taksit_sayisi: Optional[int] = Query(1),
    tarih: Optional[str] = Query(None),
    eklenecek_ders_hakki: Optional[int] = Query(0),
    sinif_id: Optional[int] = Query(None),
    sinif_adi: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if odeme_body is not None:
        odeme = odeme_body
    else:
        if ogrenci_id is None or tutar is None:
            raise HTTPException(status_code=400, detail="Öğrenci ID ve tutar girilmesi zorunludur.")
        odeme = schemas.OdemeCreate(
            ogrenci_id=ogrenci_id,
            tutar=tutar,
            odeme_yontemi=odeme_yontemi,
            durum=durum,
            odeme_periyodu=odeme_periyodu,
            taksit_sayisi=taksit_sayisi,
            tarih=tarih,
            eklenecek_ders_hakki=eklenecek_ders_hakki or 0,
            sinif_id=sinif_id,
            sinif_adi=sinif_adi
        )

    ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
    if not ogrenci:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Öğrenci bulunamadı.")

    hedef_akademi = ogrenci.akademi_adi or current_user.akademi_adi or "Test1"

    def parse_date_str(d_str):
        if not d_str or not d_str.strip():
            return datetime.utcnow()
        try:
            s = d_str.strip()
            if len(s) == 10:
                return datetime.strptime(s, "%Y-%m-%d")
            return datetime.fromisoformat(s)
        except Exception:
            return datetime.utcnow()

    tarih_val = parse_date_str(odeme.tarih)
    ilk_odeme = None

    # Burslu Ödeme Mantığı (Sınıf / Branş Bazlı Burs)
    if (odeme.odeme_turu or "").strip().lower() == "burslu":
        target_sinif = None
        if odeme.sinif_id:
            target_sinif = db.query(models.Sinif).filter(models.Sinif.id == odeme.sinif_id).first()
        elif odeme.sinif_adi and odeme.sinif_adi.strip():
            s_name = odeme.sinif_adi.strip()
            target_sinif = db.query(models.Sinif).filter(
                models.Sinif.sinif_adi == s_name,
                models.Sinif.akademi_adi == hedef_akademi
            ).first()
            if not target_sinif:
                target_sinif = models.Sinif(sinif_adi=s_name, kapasite=20, akademi_adi=hedef_akademi)
                db.add(target_sinif)
                db.commit()
                db.refresh(target_sinif)

        if not target_sinif:
            raise HTTPException(status_code=400, detail="Burslu işlem için lütfen burs uygulanacak ders / branşı seçiniz.")

        ogrenci_sinif = db.query(models.OgrenciSinif).filter(
            models.OgrenciSinif.ogrenci_id == ogrenci.id,
            models.OgrenciSinif.sinif_id == target_sinif.id
        ).first()
        eklenecek_hak = int(odeme.eklenecek_ders_hakki or 0)
        if not ogrenci_sinif:
            ogrenci_sinif = models.OgrenciSinif(
                ogrenci_id=ogrenci.id,
                sinif_id=target_sinif.id,
                kalan_ders_hakki=max(0, eklenecek_hak),
                burslu=True
            )
            db.add(ogrenci_sinif)
        else:
            ogrenci_sinif.burslu = True
            if eklenecek_hak > 0:
                ogrenci_sinif.kalan_ders_hakki += eklenecek_hak

        cur_aciklama = (odeme.aciklama or "").strip() or f"Burslu ({target_sinif.sinif_adi})"
        ilk_odeme = models.Odeme(
            ogrenci_id=odeme.ogrenci_id,
            tutar=0.0,
            tarih=tarih_val,
            odeme_yontemi="Burslu",
            odeme_turu="Burslu",
            durum="Ödendi",
            odeme_periyodu="Burslu",
            taksit_sayisi=1,
            taksit_no=1,
            aciklama=cur_aciklama,
            sinif_adi=target_sinif.sinif_adi,
            akademi_adi=hedef_akademi
        )
        db.add(ilk_odeme)
        db.commit()
        db.refresh(ilk_odeme)
        return ilk_odeme

    # Taksitli Ödeme Mantığı (taksit_sayisi > 1)
    if odeme.taksit_sayisi and odeme.taksit_sayisi > 1:
        taksit_adedi = odeme.taksit_sayisi
        toplam_tam = round(float(odeme.tutar or 0))
        base_taksit = int(round((toplam_tam / taksit_adedi) / 50.0) * 50)
        if base_taksit <= 0 or base_taksit * (taksit_adedi - 1) >= toplam_tam:
            base_taksit = int(toplam_tam // taksit_adedi)
        son_taksit = toplam_tam - (base_taksit * (taksit_adedi - 1))
        
        tarih_listesi = odeme.taksit_tarihleri or []
        tutar_listesi = odeme.taksit_tutar_listesi or []

        for i in range(taksit_adedi):
            default_tutar = float(son_taksit if i == taksit_adedi - 1 else base_taksit)
            cur_tutar = round(float(tutar_listesi[i])) if i < len(tutar_listesi) and tutar_listesi[i] is not None else default_tutar
            if i < len(tarih_listesi):
                cur_tarih = parse_date_str(tarih_listesi[i])
            else:
                cur_tarih = tarih_val + timedelta(days=30 * i)

            if i == 0:
                # 1. Taksit -> Tahsil Edildi
                cur_durum = odeme.durum or "Ödendi"
                cur_aciklama = odeme.aciklama or f"1. Taksit (1/{taksit_adedi})"
                ilk_odeme = models.Odeme(
                    ogrenci_id=odeme.ogrenci_id,
                    tutar=cur_tutar,
                    tarih=cur_tarih,
                    odeme_yontemi=odeme.odeme_yontemi,
                    odeme_turu=odeme.odeme_turu,
                    durum=cur_durum,
                    odeme_periyodu=odeme.odeme_periyodu,
                    taksit_sayisi=taksit_adedi,
                    taksit_no=1,
                    aciklama=cur_aciklama,
                    sinif_adi=odeme.sinif_adi,
                    akademi_adi=hedef_akademi
                )
                db.add(ilk_odeme)
                if cur_durum == "Ödendi":
                    ogrenci.bakiye += cur_tutar
            else:
                # 2..N. Taksit -> Bekliyor (Alacak)
                gelelcekk_odeme = models.Odeme(
                    ogrenci_id=odeme.ogrenci_id,
                    tutar=cur_tutar,
                    tarih=cur_tarih,
                    odeme_yontemi=odeme.odeme_yontemi,
                    odeme_turu=odeme.odeme_turu,
                    durum="Bekliyor",
                    odeme_periyodu=odeme.odeme_periyodu,
                    taksit_sayisi=taksit_adedi,
                    taksit_no=i + 1,
                    aciklama=f"{i + 1}. Taksit ({i + 1}/{taksit_adedi})",
                    sinif_adi=odeme.sinif_adi,
                    akademi_adi=hedef_akademi
                )
                db.add(gelelcekk_odeme)

    # Aylık Ödeme Mantığı (Aylık & 1 Taksit): Bugün ödendi + 4 Hafta (28 Gün) Sonrasına Gelecek Alacak Kaydı
    elif odeme.odeme_periyodu == "Aylık" and odeme.odeme_turu == "Kurs Ücreti":
        cur_aciklama = odeme.aciklama or "Aylık Ödeme (Tahsil Edildi)"
        ilk_odeme = models.Odeme(
            ogrenci_id=odeme.ogrenci_id,
            tutar=odeme.tutar,
            tarih=tarih_val,
            odeme_yontemi=odeme.odeme_yontemi,
            odeme_turu=odeme.odeme_turu,
            durum=odeme.durum or "Ödendi",
            odeme_periyodu=odeme.odeme_periyodu,
            taksit_sayisi=1,
            taksit_no=1,
            aciklama=cur_aciklama,
            sinif_adi=odeme.sinif_adi,
            akademi_adi=hedef_akademi
        )
        db.add(ilk_odeme)
        if (odeme.durum or "Ödendi") == "Ödendi":
            ogrenci.bakiye += odeme.tutar

        # 4 Hafta (28 Gün) Sonraki Gelecek Ödeme / Alacak Kaydı
        gelecek_tarih = tarih_val + timedelta(days=28)
        gelecek_alacak = models.Odeme(
            ogrenci_id=odeme.ogrenci_id,
            tutar=odeme.tutar,
            tarih=gelecek_tarih,
            odeme_yontemi=odeme.odeme_yontemi,
            odeme_turu=odeme.odeme_turu,
            durum="Bekliyor",
            odeme_periyodu=odeme.odeme_periyodu,
            taksit_sayisi=1,
            taksit_no=2,
            aciklama="4 Hafta Sonraki Ödeme (Alacak)",
            sinif_adi=odeme.sinif_adi,
            akademi_adi=hedef_akademi
        )
        db.add(gelecek_alacak)

    # Senelik / Peşin Ödeme veya Diğer Ödemeler
    else:
        cur_aciklama = odeme.aciklama or "Peşin / Diğer Ödeme"
        ilk_odeme = models.Odeme(
            ogrenci_id=odeme.ogrenci_id,
            tutar=odeme.tutar,
            tarih=tarih_val,
            odeme_yontemi=odeme.odeme_yontemi,
            odeme_turu=odeme.odeme_turu,
            durum=odeme.durum or "Ödendi",
            odeme_periyodu=odeme.odeme_periyodu,
            taksit_sayisi=1,
            taksit_no=1,
            aciklama=cur_aciklama,
            sinif_adi=odeme.sinif_adi,
            akademi_adi=hedef_akademi
        )
        db.add(ilk_odeme)
        if (odeme.durum or "Ödendi") == "Ödendi":
            ogrenci.bakiye += odeme.tutar

    # Ders hakkı tanımı
    if odeme.eklenecek_ders_hakki > 0:
        target_sinif = None
        if odeme.sinif_id:
            target_sinif = db.query(models.Sinif).filter(models.Sinif.id == odeme.sinif_id).first()
        elif odeme.sinif_adi and odeme.sinif_adi.strip():
            s_name = odeme.sinif_adi.strip()
            target_sinif = db.query(models.Sinif).filter(
                models.Sinif.sinif_adi == s_name,
                models.Sinif.akademi_adi == hedef_akademi
            ).first()
            if not target_sinif:
                target_sinif = models.Sinif(sinif_adi=s_name, kapasite=20, akademi_adi=hedef_akademi)
                db.add(target_sinif)
                db.commit()
                db.refresh(target_sinif)

        if target_sinif:
            ogrenci_sinif = db.query(models.OgrenciSinif).filter(
                models.OgrenciSinif.ogrenci_id == ogrenci.id,
                models.OgrenciSinif.sinif_id == target_sinif.id
            ).first()
            if not ogrenci_sinif:
                ogrenci_sinif = models.OgrenciSinif(
                    ogrenci_id=ogrenci.id,
                    sinif_id=target_sinif.id,
                    kalan_ders_hakki=odeme.eklenecek_ders_hakki
                )
                db.add(ogrenci_sinif)
            else:
                ogrenci_sinif.kalan_ders_hakki += odeme.eklenecek_ders_hakki

    db.commit()
    if ilk_odeme:
        db.refresh(ilk_odeme)
        return ilk_odeme

    raise HTTPException(status_code=400, detail="Ödeme oluşturulamadı.")


@app.put("/odemeler/{odeme_id}/odendi", response_model=schemas.OdemeResponse)
def odeme_tahsil_et(
    odeme_id: int,
    tahsilat: Optional[schemas.OdemeTahsilatCreate] = Body(None),
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    odeme = db.query(models.Odeme).filter(models.Odeme.id == odeme_id).first()
    if not odeme:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")

    if odeme.durum == "Ödendi":
        raise HTTPException(status_code=400, detail="Bu ödeme zaten tahsil edilmiş.")

    # Orijinal tarihi sakla
    eski_tarih = odeme.tarih

    odeme.durum = "Ödendi"
    if tahsilat:
        if tahsilat.odeme_yontemi:
            odeme.odeme_yontemi = tahsilat.odeme_yontemi
        if tahsilat.aciklama is not None and tahsilat.aciklama.strip():
            odeme.aciklama = tahsilat.aciklama.strip()
        if tahsilat.tarih:
            try:
                t_str = tahsilat.tarih.strip()
                if len(t_str) == 10:
                    odeme.tarih = datetime.strptime(t_str, "%Y-%m-%d")
                else:
                    odeme.tarih = datetime.fromisoformat(t_str)
            except Exception:
                pass

    # Öğrencinin bakiyesini güncelle
    ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
    if ogrenci:
        ogrenci.bakiye += odeme.tutar

    db.flush()

    # Aylık ödeme için 4 hafta sonraki ödeme alındı işaretlendiğinde, gecikmeli alınsa bile ORİJİNAL vade tarihinden (eski_tarih) 4 hafta (28 gün) sonrasına yeni alacak oluştur
    if odeme.odeme_periyodu == "Aylık" and (not odeme.taksit_sayisi or odeme.taksit_sayisi <= 1):
        baz_tarih = eski_tarih if eski_tarih else odeme.tarih
        yeni_tarih = baz_tarih + timedelta(days=28)

        # Bu ödeme DIŞINDA, gelecekte bekleyen/gecikmiş başka bir ödeme var mı kontrol et
        mevcut_gelecek = db.query(models.Odeme).filter(
            models.Odeme.ogrenci_id == odeme.ogrenci_id,
            models.Odeme.id != odeme.id,
            models.Odeme.durum.in_(["Bekliyor", "Gecikti"]),
            models.Odeme.tarih >= (baz_tarih + timedelta(days=1))
        ).first()

        if not mevcut_gelecek:
            yeni_taksit_no = (odeme.taksit_no + 1) if odeme.taksit_no else 1
            yeni_gelecek_alacak = models.Odeme(
                ogrenci_id=odeme.ogrenci_id,
                tutar=odeme.tutar,
                tarih=yeni_tarih,
                odeme_yontemi=odeme.odeme_yontemi,
                odeme_turu=odeme.odeme_turu or "Kurs Ücreti",
                durum="Bekliyor",
                odeme_periyodu="Aylık",
                taksit_sayisi=1,
                taksit_no=yeni_taksit_no,
                aciklama="4 Hafta Sonraki Ödeme (Alacak)",
                sinif_adi=odeme.sinif_adi,
                akademi_adi=(ogrenci.akademi_adi if ogrenci else None) or odeme.akademi_adi or current_user.akademi_adi or "Test1"
            )
            db.add(yeni_gelecek_alacak)

    db.commit()
    db.refresh(odeme)
    return odeme

@app.put("/odemeler/{odeme_id}/geri-al", response_model=schemas.OdemeResponse)
def odeme_geri_al(
    odeme_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    odeme = db.query(models.Odeme).options(joinedload(models.Odeme.ogrenci)).filter(models.Odeme.id == odeme_id).first()
    if not odeme:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")
    odeme_ak = (odeme.ogrenci.akademi_adi if odeme.ogrenci else None) or odeme.akademi_adi
    if current_user.akademi_adi and odeme_ak and odeme_ak != current_user.akademi_adi:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")

    if odeme.durum == "Ödendi":
        ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
        if ogrenci:
            ogrenci.bakiye -= odeme.tutar
            if ogrenci.bakiye < 0:
                ogrenci.bakiye = 0.0

        odeme.durum = "Bekliyor"
        db.commit()
        db.refresh(odeme)

    return odeme


@app.put("/odemeler/{odeme_id}", response_model=schemas.OdemeResponse)
def update_odeme(
    odeme_id: int,
    odeme_update: schemas.OdemeUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    odeme = db.query(models.Odeme).options(joinedload(models.Odeme.ogrenci)).filter(models.Odeme.id == odeme_id).first()
    if not odeme:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")
    odeme_ak = (odeme.ogrenci.akademi_adi if odeme.ogrenci else None) or odeme.akademi_adi
    if current_user.akademi_adi and odeme_ak and odeme_ak != current_user.akademi_adi:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")

    if odeme_update.tutar is not None:
        if odeme.durum == "Ödendi":
            ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
            if ogrenci:
                ogrenci.bakiye += (odeme_update.tutar - odeme.tutar)
        odeme.tutar = odeme_update.tutar

    if odeme_update.odeme_yontemi is not None:
        odeme.odeme_yontemi = odeme_update.odeme_yontemi

    if odeme_update.aciklama is not None:
        odeme.aciklama = odeme_update.aciklama.strip()

    if odeme_update.durum is not None:
        odeme.durum = odeme_update.durum

    if odeme_update.tarih:
        try:
            t_str = odeme_update.tarih.strip()
            if len(t_str) == 10:
                odeme.tarih = datetime.strptime(t_str, "%Y-%m-%d")
            else:
                odeme.tarih = datetime.fromisoformat(t_str)
        except Exception:
            pass

    db.commit()
    db.refresh(odeme)
    return odeme


@app.delete("/odemeler/{odeme_id}", status_code=status.HTTP_200_OK)
def delete_odeme(
    odeme_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    odeme = db.query(models.Odeme).options(joinedload(models.Odeme.ogrenci)).filter(models.Odeme.id == odeme_id).first()
    if not odeme:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")
    odeme_ak = (odeme.ogrenci.akademi_adi if odeme.ogrenci else None) or odeme.akademi_adi
    if current_user.akademi_adi and odeme_ak and odeme_ak != current_user.akademi_adi:
        raise HTTPException(status_code=404, detail="Ödeme kaydı bulunamadı.")

    if odeme.durum == "Ödendi":
        ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
        if ogrenci:
            ogrenci.bakiye = max(0.0, ogrenci.bakiye - odeme.tutar)

    was_burslu = (odeme.odeme_turu or "").strip().lower() == "burslu"
    burs_ogrenci_id = odeme.ogrenci_id
    burs_sinif_adi = odeme.sinif_adi
    burs_odeme_id = odeme.id

    db.delete(odeme)
    db.flush()

    if was_burslu and burs_sinif_adi:
        kalan_burs_kaydi = db.query(models.Odeme).filter(
            models.Odeme.ogrenci_id == burs_ogrenci_id,
            models.Odeme.sinif_adi == burs_sinif_adi,
            models.Odeme.odeme_turu == "Burslu",
            models.Odeme.id != burs_odeme_id
        ).first()
        if not kalan_burs_kaydi:
            os_rec = db.query(models.OgrenciSinif).join(models.Sinif).filter(
                models.OgrenciSinif.ogrenci_id == burs_ogrenci_id,
                models.Sinif.sinif_adi == burs_sinif_adi
            ).first()
            if os_rec:
                os_rec.burslu = False

    db.commit()
    return {"mesaj": "Ödeme kaydı başarıyla silindi."}


# ==================== ÖN KAYIT ENDPOINTLERİ ====================
@app.get("/on-kayitlar/", response_model=List[schemas.OnKayitResponse])
def get_on_kayitlar(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.OnKayit)
    if current_user.akademi_adi:
        query = query.filter(models.OnKayit.akademi_adi == current_user.akademi_adi)
    return query.order_by(models.OnKayit.id.desc()).all()


@app.post("/on-kayitlar/", response_model=schemas.OnKayitResponse, status_code=status.HTTP_201_CREATED)
def create_on_kayit(
    on_kayit: schemas.OnKayitCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    yeni_kayit = models.OnKayit(
        ogrenci_adi=on_kayit.ogrenci_adi.strip(),
        ogrenci_soyadi=on_kayit.ogrenci_soyadi.strip(),
        ogrenci_meslek=on_kayit.ogrenci_meslek.strip() if on_kayit.ogrenci_meslek and on_kayit.ogrenci_meslek.strip() else None,
        veli_adi=on_kayit.veli_adi.strip() if on_kayit.veli_adi and on_kayit.veli_adi.strip() else None,
        veli_soyadi=on_kayit.veli_soyadi.strip() if on_kayit.veli_soyadi and on_kayit.veli_soyadi.strip() else None,
        veli_meslek=on_kayit.veli_meslek.strip() if on_kayit.veli_meslek and on_kayit.veli_meslek.strip() else None,
        telefon=on_kayit.telefon.strip() if on_kayit.telefon and on_kayit.telefon.strip() else None,
        ilgilenilen_brans=on_kayit.ilgilenilen_brans.strip() if on_kayit.ilgilenilen_brans and on_kayit.ilgilenilen_brans.strip() else None,
        notlar=on_kayit.notlar.strip() if on_kayit.notlar and on_kayit.notlar.strip() else None,
        dogum_tarihi=on_kayit.dogum_tarihi.strip() if on_kayit.dogum_tarihi and on_kayit.dogum_tarihi.strip() else None,
        durum=on_kayit.durum if on_kayit.durum else "Aranacak",
        akademi_adi=current_user.akademi_adi or "Test1"
    )
    db.add(yeni_kayit)
    db.commit()
    db.refresh(yeni_kayit)
    return yeni_kayit

@app.put("/on-kayitlar/{kayit_id}", response_model=schemas.OnKayitResponse)
def update_on_kayit(
    kayit_id: int,
    on_kayit_data: schemas.OnKayitUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    kayit = db.query(models.OnKayit).filter(models.OnKayit.id == kayit_id).first()
    if not kayit or (current_user.akademi_adi and kayit.akademi_adi != current_user.akademi_adi):
        raise HTTPException(status_code=404, detail="Kayıt bulunamadı")
    
    update_data = on_kayit_data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if isinstance(value, str):
            cleaned = value.strip()
            value = cleaned if (cleaned or key in ("ogrenci_adi", "ogrenci_soyadi", "durum")) else None
        setattr(kayit, key, value)
        
    db.commit()
    db.refresh(kayit)
    return kayit

@app.put("/on-kayitlar/{kayit_id}/durum", response_model=schemas.OnKayitResponse)
def update_on_kayit_durum(
    kayit_id: int,
    durum_data: schemas.OnKayitDurumUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    kayit = db.query(models.OnKayit).filter(models.OnKayit.id == kayit_id).first()
    if not kayit or (current_user.akademi_adi and kayit.akademi_adi != current_user.akademi_adi):
        raise HTTPException(status_code=404, detail="Ön kayıt bulunamadı.")
    
    kayit.durum = durum_data.durum
    db.commit()
    db.refresh(kayit)
    return kayit


@app.delete("/on-kayitlar/{kayit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_on_kayit(
    kayit_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    kayit = db.query(models.OnKayit).filter(models.OnKayit.id == kayit_id).first()
    if not kayit or (current_user.akademi_adi and kayit.akademi_adi != current_user.akademi_adi):
        raise HTTPException(status_code=404, detail="Ön kayıt bulunamadı.")
    db.delete(kayit)
    db.commit()
    return None


# ==================== AKADEMİ ENDPOINTLERİ ====================
@app.get("/akademiler/", response_model=List[schemas.AkademiPublicResponse])
def get_akademiler(db: Session = Depends(get_db)):
    return db.query(models.Akademi).order_by(models.Akademi.id.asc()).all()

@app.get("/akademiler/detayli")
def get_akademiler_detayli(
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    akademiler = db.query(models.Akademi).order_by(models.Akademi.id.asc()).all()
    all_users = db.query(models.Kullanici).all()
    result = []
    for ak in akademiler:
        ak_users = [u for u in all_users if u.akademi_adi == ak.name]
        admin_user = next((u for u in ak_users if u.rol == "Yönetici" and u.kullanici_adi.lower() != "doruk"), None)
        if not admin_user:
            admin_user = next((u for u in ak_users if u.rol == "Yönetici"), None)
        result.append({
            "id": ak.id,
            "name": ak.name,
            "eklenme_tarihi": ak.eklenme_tarihi,
            "admin_kullanici_adi": admin_user.kullanici_adi if admin_user else "Tanımsız",
            "admin_ad_soyad": admin_user.ad_soyad if admin_user else "-",
            "kullanici_sayisi": len(ak_users),
            "is_maintenance_mode": getattr(ak, "is_maintenance_mode", False)
        })
    return result

@app.put('/akademiler/{akademi_id}/maintenance')
def update_akademi_maintenance(
    akademi_id: int,
    ayarlar: schemas.AkademiUpdate,
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    akademi = db.query(models.Akademi).filter(models.Akademi.id == akademi_id).first()
    if not akademi:
        raise HTTPException(status_code=404, detail='Akademi bulunamadı.')
    
    if ayarlar.is_maintenance_mode is not None:
        akademi.is_maintenance_mode = ayarlar.is_maintenance_mode
    if ayarlar.maintenance_message is not None:
        akademi.maintenance_message = ayarlar.maintenance_message
    if ayarlar.maintenance_end_time is not None:
        akademi.maintenance_end_time = ayarlar.maintenance_end_time
        
    db.commit()
    db.refresh(akademi)
    return akademi

@app.delete('/akademiler/{akademi_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_akademi(
    akademi_id: int,
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    ak = db.query(models.Akademi).filter(models.Akademi.id == akademi_id).first()
    if not ak:
        raise HTTPException(status_code=404, detail="Akademi bulunamadı.")
    
    total_count = db.query(models.Akademi).count()
    if total_count <= 1:
        raise HTTPException(status_code=400, detail="Sistemde en az bir aktif akademi bulunmalıdır. Son akademi silinemez.")

    ak_name = ak.name
    try:
        # 1. İlişkili sınıfların, öğrencilerin ve dersliklerin id listeleri
        sinif_ids = [s[0] for s in db.query(models.Sinif.id).filter(models.Sinif.akademi_adi == ak_name).all()]
        ogrenci_ids = [o[0] for o in db.query(models.Ogrenci.id).filter(models.Ogrenci.akademi_adi == ak_name).all()]
        derslik_ids = [d[0] for d in db.query(models.Derslik.id).filter(models.Derslik.akademi_adi == ak_name).all()]

        # 2. Alt ilişkileri temizle
        if sinif_ids or derslik_ids:
            dp_filter = []
            if sinif_ids:
                dp_filter.append(models.DersProgrami.sinif_id.in_(sinif_ids))
            if derslik_ids:
                dp_filter.append(models.DersProgrami.derslik_id.in_(derslik_ids))
            db.query(models.DersProgrami).filter(or_(*dp_filter)).delete(synchronize_session=False)

        if ogrenci_ids or sinif_ids:
            os_filter = []
            if ogrenci_ids:
                os_filter.append(models.OgrenciSinif.ogrenci_id.in_(ogrenci_ids))
            if sinif_ids:
                os_filter.append(models.OgrenciSinif.sinif_id.in_(sinif_ids))
            db.query(models.OgrenciSinif).filter(or_(*os_filter)).delete(synchronize_session=False)

        # Yoklamalar
        yok_filter = [models.Yoklama.akademi_adi == ak_name]
        if ogrenci_ids:
            yok_filter.append(models.Yoklama.ogrenci_id.in_(ogrenci_ids))
        if sinif_ids:
            yok_filter.append(models.Yoklama.sinif_id.in_(sinif_ids))
        db.query(models.Yoklama).filter(or_(*yok_filter)).delete(synchronize_session=False)

        # Ödemeler
        odeme_filter = [models.Odeme.akademi_adi == ak_name]
        if ogrenci_ids:
            odeme_filter.append(models.Odeme.ogrenci_id.in_(ogrenci_ids))
        db.query(models.Odeme).filter(or_(*odeme_filter)).delete(synchronize_session=False)

        # Öğrenciler, Sınıflar, Derslikler
        db.query(models.Ogrenci).filter(models.Ogrenci.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.Sinif).filter(models.Sinif.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.Derslik).filter(models.Derslik.akademi_adi == ak_name).delete(synchronize_session=False)

        # Diğer Akademi tabloları
        db.query(models.Ogretmen).filter(models.Ogretmen.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.Personel).filter(models.Personel.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.OnKayit).filter(models.OnKayit.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.Degerlendirme).filter(models.Degerlendirme.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.SezonArsivi).filter(models.SezonArsivi.akademi_adi == ak_name).delete(synchronize_session=False)
        db.query(models.Kullanici).filter(
            models.Kullanici.akademi_adi == ak_name,
            models.Kullanici.kullanici_adi != "doruk"
        ).delete(synchronize_session=False)

        # Süper admin silinen akademiye bağlıysa akademi_adi bilgisini kalan ilk akademiye güncelle
        super_admin = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == "doruk").first()
        if super_admin and super_admin.akademi_adi == ak_name:
            remaining_ak = db.query(models.Akademi).filter(models.Akademi.id != akademi_id).first()
            super_admin.akademi_adi = remaining_ak.name if remaining_ak else "Test1"

        # Akademinin kendisini sil
        db.delete(ak)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Akademi silinirken veritabanı hatası oluştu: {str(e)}")

    return None

@app.post("/akademiler/", response_model=schemas.AkademiResponse, status_code=status.HTTP_201_CREATED)
def create_akademi(
    akademi: schemas.AkademiCreate, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    existing = db.query(models.Akademi).filter(models.Akademi.name == akademi.name.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Bu isimde bir akademi zaten mevcut!")
    ak_clean = akademi.name.strip()
    yeni_ak = models.Akademi(name=ak_clean)
    db.add(yeni_ak)
    for default_kat in ("Dans", "Müzik", "Bale"):
        db.add(models.SinifKategori(ad=default_kat, akademi_adi=ak_clean))
    db.commit()
    db.refresh(yeni_ak)
    return yeni_ak

@app.post("/akademiler/kurulum", response_model=schemas.TokenResponse, status_code=status.HTTP_201_CREATED)
def kurulum_akademi(
    data: schemas.AkademiKurulumCreate,
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    ak_name = data.akademi_adi.strip()
    k_name = data.kullanici_adi.strip()
    if not ak_name or not k_name or not data.sifre.strip():
        raise HTTPException(status_code=400, detail="Akademi adı, kullanıcı adı ve şifre zorunludur.")

    existing_ak = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
    if existing_ak:
        raise HTTPException(status_code=400, detail=f"'{ak_name}' isimli akademi zaten veritabanında mevcut!")

    existing_user = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == k_name).first()
    if existing_user:
        raise HTTPException(status_code=400, detail=f"'{k_name}' kullanıcı adı zaten kullanımda!")

    # Mevcut sistem bakım durumunu koru
    active_maint = db.query(models.Akademi).filter(models.Akademi.is_maintenance_mode == True).first()

    try:
        # 1. Yeni Akademi ve İlk Yönetici Kullanıcısını Tek Transaction İçinde Oluştur
        yeni_ak = models.Akademi(
            name=ak_name,
            is_maintenance_mode=bool(active_maint),
            maintenance_message=active_maint.maintenance_message if active_maint else None,
            maintenance_end_time=active_maint.maintenance_end_time if active_maint else None
        )
        db.add(yeni_ak)

        yeni_user = models.Kullanici(
            kullanici_adi=k_name,
            sifre=hash_password(data.sifre.strip()),
            rol="Yönetici",
            ad_soyad=data.ad_soyad.strip() if data.ad_soyad else f"{ak_name} Yöneticisi",
            akademi_adi=ak_name
        )
        db.add(yeni_user)
        for default_kat in ("Dans", "Müzik", "Bale"):
            db.add(models.SinifKategori(ad=default_kat, akademi_adi=ak_name))
        db.commit()
        db.refresh(yeni_ak)
        db.refresh(yeni_user)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Kurulum sırasında veritabanı hatası: {str(e)}")

    # 3. Otomatik JWT Access & Refresh Token üret
    token_payload = {
        "sub": yeni_user.kullanici_adi, 
        "rol": yeni_user.rol,
        "akademi_adi": ak_name
    }
    access_token = create_access_token(data=token_payload)
    refresh_token = create_refresh_token(data=token_payload)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": yeni_user
    }


@app.get("/akademiler/ayarlar", response_model=schemas.AkademiResponse)
def get_akademi_ayarlar(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if not current_user.akademi_adi:
        raise HTTPException(status_code=400, detail="Kullanıcı bir akademiye bağlı değil.")
    
    akademi = db.query(models.Akademi).filter(models.Akademi.name == current_user.akademi_adi).first()
    if not akademi:
        raise HTTPException(status_code=404, detail="Akademi bulunamadı.")
        
    return akademi


@app.get("/akademiler/ayarlar/pending-automations", response_model=List[schemas.PendingMessageResponse])
def get_pending_automations(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if not current_user.akademi_adi:
        raise HTTPException(status_code=400, detail="Kullanıcı bir akademiye bağlı değil.")
        
    akademi = db.query(models.Akademi).filter(models.Akademi.name == current_user.akademi_adi).first()
    if not akademi:
        raise HTTPException(status_code=404, detail="Akademi bulunamadı.")
        
    bugun = datetime.now()
    bugun_ay_gun = bugun.strftime("%m-%d")
    bugun_baslangic = datetime(bugun.year, bugun.month, bugun.day)
    bugun_bitis = bugun_baslangic + timedelta(days=1)
    
    gecen_hafta_baslangic = bugun_baslangic - timedelta(days=7)
    gecen_hafta_bitis = gecen_hafta_baslangic + timedelta(days=1)

    ozel_gunler = {
        "01-01": "Yılbaşı",
        "04-23": "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı",
        "05-01": "1 Mayıs Emek ve Dayanışma Günü",
        "05-19": "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı",
        "07-15": "15 Temmuz Demokrasi ve Milli Birlik Günü",
        "08-30": "30 Ağustos Zafer Bayramı",
        "10-29": "29 Ekim Cumhuriyet Bayramı"
    }
    bugun_ozel_gun_mu = ozel_gunler.get(bugun_ay_gun)

    aktif_ogrenciler = db.query(models.Ogrenci).filter(
        models.Ogrenci.durum == "Aktif",
        models.Ogrenci.akademi_adi == current_user.akademi_adi
    ).all()

    pending_messages = []
    
    # 1. Doğum Günü ve Özel Gün
    for ogrenci in aktif_ogrenciler:
        iletisim_tel = get_effective_student_phone(ogrenci)
        if not iletisim_tel:
            continue
        if ogrenci.dogum_tarihi and akademi.msg_dogum_gunu and akademi.is_msg_dogum_gunu_active:
            try:
                dt_parts = ogrenci.dogum_tarihi.split("-")
                if len(dt_parts) >= 3:
                    o_ay_gun = f"{dt_parts[1]}-{dt_parts[2]}"
                    if o_ay_gun == bugun_ay_gun:
                        d_mesaj = akademi.msg_dogum_gunu.format(isim=ogrenci.isim, soyisim=ogrenci.soyisim)
                        pending_messages.append({
                            "id": ogrenci.id,
                            "isim": f"{ogrenci.isim} {ogrenci.soyisim}",
                            "phone": iletisim_tel,
                            "message": d_mesaj,
                            "tur": "dogum_gunu"
                        })
            except Exception:
                pass
                
        if bugun_ozel_gun_mu and akademi.msg_ozel_gun and akademi.is_msg_ozel_gun_active:
            try:
                o_mesaj = akademi.msg_ozel_gun.format(isim=ogrenci.isim, soyisim=ogrenci.soyisim, ozel_gun_adi=bugun_ozel_gun_mu)
                pending_messages.append({
                    "id": ogrenci.id,
                    "isim": f"{ogrenci.isim} {ogrenci.soyisim}",
                    "phone": iletisim_tel,
                    "message": o_mesaj,
                    "tur": "ozel_gun"
                })
            except Exception:
                pass

    # 2. Ödeme Hatırlatmaları
    bekleyen_odemeler = db.query(models.Odeme).filter(
        models.Odeme.durum.in_(["Bekliyor", "Gecikti"]),
        models.Odeme.akademi_adi == current_user.akademi_adi
    ).all()
    
    for odeme in bekleyen_odemeler:
        if not odeme.tarih or not akademi.msg_odeme_hatirlatma or not akademi.is_msg_odeme_hatirlatma_active:
            continue
        if (odeme.odeme_turu or "").strip().lower() == "burslu" or (odeme.tutar or 0) <= 0:
            continue
            
        is_today = bugun_baslangic <= odeme.tarih < bugun_bitis
        is_week_ago = gecen_hafta_baslangic <= odeme.tarih < gecen_hafta_bitis
        
        if not (is_today or is_week_ago):
            continue
            
        ogrenci = db.query(models.Ogrenci).options(
            joinedload(models.Ogrenci.siniflar).joinedload(models.OgrenciSinif.sinif)
        ).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
        iletisim_tel = get_effective_student_phone(ogrenci) if ogrenci else None
        if not ogrenci or not iletisim_tel or ogrenci.durum != "Aktif":
            continue
        if odeme.sinif_adi and odeme.sinif_adi in ogrenci.burslu_siniflar:
            continue
        if not odeme.sinif_adi and ogrenci.tum_siniflar_burslu_mu:
            continue
            
        try:
            vade_str = odeme.tarih.strftime("%d.%m.%Y")
            mesaj = akademi.msg_odeme_hatirlatma.format(
                isim=ogrenci.isim, 
                soyisim=ogrenci.soyisim, 
                tutar=odeme.tutar,
                vade=vade_str
            )
            pending_messages.append({
                "id": ogrenci.id,
                "isim": f"{ogrenci.isim} {ogrenci.soyisim}",
                "phone": iletisim_tel,
                "message": mesaj,
                "tur": "odeme_hatirlatma"
            })
        except Exception:
            pass

    # 3. Ders Hatırlatmaları
    tomorrow = datetime.now() + timedelta(days=1)
    gunler = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]
    yarin_gun_str = gunler[tomorrow.weekday()]
    
    yarin_dersleri = db.query(models.DersProgrami).join(models.Sinif).filter(
        models.DersProgrami.gun == yarin_gun_str,
        models.Sinif.akademi_adi == current_user.akademi_adi
    ).all()
    
    for ders in yarin_dersleri:
        ogrenci_siniflar = db.query(models.OgrenciSinif).filter(models.OgrenciSinif.sinif_id == ders.sinif_id).all()
        for os_relation in ogrenci_siniflar:
            ogrenci = os_relation.ogrenci
            iletisim_tel = get_effective_student_phone(ogrenci) if ogrenci else None
            if ogrenci and iletisim_tel and ogrenci.durum == "Aktif":
                ders_adi = ders.ders_adi or "Ders"
                if akademi.msg_ders_hatirlatma and akademi.is_msg_ders_hatirlatma_active:
                    try:
                        mesaj = akademi.msg_ders_hatirlatma.format(
                            isim=ogrenci.isim,
                            soyisim=ogrenci.soyisim,
                            ders_adi=ders_adi,
                            gun=yarin_gun_str,
                            saat=ders.baslangic_saati
                        )
                        pending_messages.append({
                            "id": ogrenci.id,
                            "isim": f"{ogrenci.isim} {ogrenci.soyisim}",
                            "phone": iletisim_tel,
                            "message": mesaj,
                            "tur": "ders_hatirlatma"
                        })
                    except Exception:
                        pass
        
        if ders.ogretmen_adi and getattr(akademi, 'msg_ogretmen_hatirlatma', None) and getattr(akademi, 'is_msg_ogretmen_hatirlatma_active', False):
            ogretmen = db.query(models.Ogretmen).filter(
                models.Ogretmen.isim == ders.ogretmen_adi,
                models.Ogretmen.akademi_adi == current_user.akademi_adi
            ).first()
            if ogretmen and ogretmen.telefon and ogretmen.durum == "Aktif":
                try:
                    mesaj = akademi.msg_ogretmen_hatirlatma.format(
                        ogretmen_adi=ogretmen.isim,
                        ders_adi=ders.ders_adi or "Ders",
                        tarih=yarin_gun_str,
                        saat=ders.baslangic_saati
                    )
                    pending_messages.append({
                        "id": -ogretmen.id if ogretmen.id else -999,
                        "isim": ogretmen.isim,
                        "phone": ogretmen.telefon,
                        "message": mesaj,
                        "tur": "ogretmen_hatirlatma"
                    })
                except Exception:
                    pass
                    
    return pending_messages

@app.put("/akademiler/ayarlar", response_model=schemas.AkademiResponse)
def update_akademi_ayarlar(
    ayarlar: schemas.AkademiUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if current_user.rol != "Yönetici":
        raise HTTPException(status_code=403, detail="Bu işlem için yönetici yetkisi gerekiyor.")
        
    if not current_user.akademi_adi:
        raise HTTPException(status_code=400, detail="Kullanıcı bir akademiye bağlı değil.")
        
    akademi = db.query(models.Akademi).filter(models.Akademi.name == current_user.akademi_adi).first()
    if not akademi:
        raise HTTPException(status_code=404, detail="Akademi bulunamadı.")
        
    if ayarlar.whatsapp_provider is not None:
        akademi.whatsapp_provider = ayarlar.whatsapp_provider
    if ayarlar.whatsapp_api_key is not None:
        akademi.whatsapp_api_key = ayarlar.whatsapp_api_key
    if ayarlar.whatsapp_phone_number is not None:
        akademi.whatsapp_phone_number = ayarlar.whatsapp_phone_number
    if ayarlar.msg_kayit is not None:
        akademi.msg_kayit = ayarlar.msg_kayit
    if ayarlar.msg_ders_hatirlatma is not None:
        akademi.msg_ders_hatirlatma = ayarlar.msg_ders_hatirlatma
    if ayarlar.msg_odeme_hatirlatma is not None:
        akademi.msg_odeme_hatirlatma = ayarlar.msg_odeme_hatirlatma
    if ayarlar.msg_devamsizlik is not None:
        akademi.msg_devamsizlik = ayarlar.msg_devamsizlik
    if ayarlar.msg_dogum_gunu is not None:
        akademi.msg_dogum_gunu = ayarlar.msg_dogum_gunu
    if ayarlar.msg_ozel_gun is not None:
        akademi.msg_ozel_gun = ayarlar.msg_ozel_gun
    if ayarlar.msg_ogretmen_hatirlatma is not None:
        akademi.msg_ogretmen_hatirlatma = ayarlar.msg_ogretmen_hatirlatma
        
    if ayarlar.is_msg_kayit_active is not None:
        akademi.is_msg_kayit_active = ayarlar.is_msg_kayit_active
    if ayarlar.is_msg_ders_hatirlatma_active is not None:
        akademi.is_msg_ders_hatirlatma_active = ayarlar.is_msg_ders_hatirlatma_active
    if ayarlar.is_msg_odeme_hatirlatma_active is not None:
        akademi.is_msg_odeme_hatirlatma_active = ayarlar.is_msg_odeme_hatirlatma_active
    if ayarlar.is_msg_devamsizlik_active is not None:
        akademi.is_msg_devamsizlik_active = ayarlar.is_msg_devamsizlik_active
    if ayarlar.is_msg_dogum_gunu_active is not None:
        akademi.is_msg_dogum_gunu_active = ayarlar.is_msg_dogum_gunu_active
    if ayarlar.is_msg_ozel_gun_active is not None:
        akademi.is_msg_ozel_gun_active = ayarlar.is_msg_ozel_gun_active
    if ayarlar.is_msg_ogretmen_hatirlatma_active is not None:
        akademi.is_msg_ogretmen_hatirlatma_active = ayarlar.is_msg_ogretmen_hatirlatma_active
        
    if ayarlar.is_maintenance_mode is not None:
        akademi.is_maintenance_mode = ayarlar.is_maintenance_mode
    if ayarlar.maintenance_message is not None:
        akademi.maintenance_message = ayarlar.maintenance_message
    if ayarlar.maintenance_end_time is not None:
        akademi.maintenance_end_time = ayarlar.maintenance_end_time

    db.commit()
    db.refresh(akademi)
    return akademi

@app.get("/public/system-status")
def get_public_system_status(db: Session = Depends(get_db)):
    akademi = db.query(models.Akademi).filter(models.Akademi.is_maintenance_mode == True).first() or db.query(models.Akademi).first()
    if not akademi:
        return {
            "is_maintenance_mode": False,
            "maintenance_message": "Sistemimizde bakım ve güncelleme çalışmaları yapılmaktadır.",
            "maintenance_end_time": ""
        }
    return {
        "is_maintenance_mode": bool(getattr(akademi, "is_maintenance_mode", False)),
        "maintenance_message": getattr(akademi, "maintenance_message", None) or "Sistemimizde bakım ve güncelleme çalışmaları yapılmaktadır. Kısa süre sonra tekrar hizmetinizde olacağız.",
        "maintenance_end_time": getattr(akademi, "maintenance_end_time", None) or ""
    }



# ==================== KULLANICI & AUTH ENDPOINTLERİ ====================
@app.post("/kullanicilar/login", response_model=schemas.TokenResponse)
@limiter.limit("30/minute")
async def login_kullanici(request: Request, credentials: schemas.KullaniciLogin, db: Session = Depends(get_db)):
    raw_username = credentials.kullanici_adi.strip()
    is_super_admin = raw_username.lower() == "doruk"
    lookup_username = "doruk" if is_super_admin else raw_username

    kullanici = db.query(models.Kullanici).filter(
        models.Kullanici.kullanici_adi == lookup_username
    ).first()

    # Süper admin (doruk) veritabanından silinmişse otomatik olarak yeniden oluştur
    if is_super_admin and not kullanici:
        kullanici = models.Kullanici(
            kullanici_adi="doruk",
            sifre=hash_password("Dd150106!"),
            rol="Yönetici",
            ad_soyad="Doruk (Yönetici)",
            akademi_adi="Test1"
        )
        db.add(kullanici)
        db.commit()
        db.refresh(kullanici)

    if not kullanici or not verify_password(credentials.sifre.strip(), kullanici.sifre):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Kullanıcı adı veya şifre hatalı!")
    
    req_akademi = credentials.akademi_adi.strip() if credentials.akademi_adi else None
    
    # Sıkı Güvenlik Kontrolü: 
    if not req_akademi and kullanici.kullanici_adi.lower() != "doruk":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Lütfen giriş yapmak istediğiniz kurumu listeden seçin.")

    # Doruk (sistem yöneticisi) hariç kimse kendi akademisi dışındaki bir kurumu seçemez.
    if kullanici.kullanici_adi.lower() != "doruk":
        if kullanici.akademi_adi != req_akademi:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bu kuruma giriş yetkiniz bulunmamaktadır! Lütfen kendi kurumunuzu seçin.")

    session_akademi = kullanici.akademi_adi or "Test1"
    
    if kullanici.kullanici_adi.lower() == "doruk" and req_akademi:
        session_akademi = req_akademi

    access_token = create_access_token(data={
        "sub": kullanici.kullanici_adi, 
        "rol": kullanici.rol,
        "akademi_adi": session_akademi
    })
    
    refresh_token = create_refresh_token(data={
        "sub": kullanici.kullanici_adi,
        "akademi_adi": session_akademi
    })

    # Yanıtta kullanıcının aktif oturum akademisini (session_akademi) dön
    user_res = schemas.KullaniciResponse.model_validate(kullanici)
    user_res.akademi_adi = session_akademi

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user_res
    }

@app.post("/kullanicilar/refresh", response_model=schemas.TokenResponse)
async def refresh_token(req: schemas.RefreshTokenRequest, db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(req.refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Geçersiz token tipi.")
        
        username: str = payload.get("sub")
        if not username:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Geçersiz token.")
            
        kullanici = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == username).first()
        if not kullanici:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Kullanıcı bulunamadı.")
            
        session_akademi = payload.get("akademi_adi") or kullanici.akademi_adi
        
        access_token = create_access_token(data={
            "sub": kullanici.kullanici_adi, 
            "rol": kullanici.rol,
            "akademi_adi": session_akademi
        })
        
        user_res = schemas.KullaniciResponse.model_validate(kullanici)
        user_res.akademi_adi = session_akademi
        
        return {
            "access_token": access_token,
            "refresh_token": req.refresh_token,
            "token_type": "bearer",
            "user": user_res
        }
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token süresi doldu, lütfen tekrar giriş yapın.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Geçersiz refresh token.")

@app.get("/kullanicilar/", response_model=List[schemas.KullaniciResponse])
def get_kullanicilar(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Kullanici)
    if current_user.akademi_adi:
        query = query.filter(models.Kullanici.akademi_adi == current_user.akademi_adi)
    return query.all()

@app.post("/kullanicilar/", response_model=schemas.KullaniciResponse, status_code=status.HTTP_201_CREATED)
def create_kullanici(
    user_data: schemas.KullaniciCreate, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    k_adi = user_data.kullanici_adi.strip()
    existing = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == k_adi).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bu kullanıcı adı zaten mevcut!")
    
    yeni_kullanici = models.Kullanici(
        kullanici_adi=k_adi,
        sifre=hash_password(user_data.sifre.strip()),
        rol=user_data.rol or "Personel",
        ad_soyad=user_data.ad_soyad.strip() if user_data.ad_soyad else None,
        akademi_adi=current_user.akademi_adi or "Test1"
    )
    db.add(yeni_kullanici)
    db.commit()
    db.refresh(yeni_kullanici)
    return yeni_kullanici

@app.delete("/kullanicilar/{user_id}", status_code=status.HTTP_200_OK)
def delete_kullanici(
    user_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    user = db.query(models.Kullanici).filter(models.Kullanici.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Kullanıcı bulunamadı!")
    
    if user.kullanici_adi == "doruk":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ana yönetici hesabı (doruk) silinemez!")

    if current_user.akademi_adi and user.akademi_adi and user.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Başka bir akademiye ait kullanıcıyı silemezsiniz!")

    db.delete(user)
    db.commit()
    return {"mesaj": "Kullanıcı başarıyla silindi."}


# ==================== ÖĞRETMENLER ENDPOINTLERİ ====================
@app.get("/ogretmenler/", response_model=List[schemas.OgretmenResponse])
def get_ogretmenler(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Ogretmen)
    if current_user.akademi_adi:
        query = query.filter(models.Ogretmen.akademi_adi == current_user.akademi_adi)
    return query.all()

@app.post("/ogretmenler/", response_model=schemas.OgretmenResponse, status_code=status.HTTP_201_CREATED)
def create_ogretmen(
    ogretmen: schemas.OgretmenCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    yeni_ogretmen = models.Ogretmen(
        isim=ogretmen.isim,
        brans=ogretmen.brans,
        telefon=ogretmen.telefon,
        eposta=ogretmen.eposta,
        baslama_tarihi=ogretmen.baslama_tarihi,
        durum=ogretmen.durum,
        notlar=ogretmen.notlar,
        akademi_adi=current_user.akademi_adi
    )
    db.add(yeni_ogretmen)
    db.commit()
    db.refresh(yeni_ogretmen)
    return yeni_ogretmen

@app.put("/ogretmenler/{ogretmen_id}", response_model=schemas.OgretmenResponse)
def update_ogretmen(
    ogretmen_id: int,
    ogretmen_update: schemas.OgretmenUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ogretmen = db.query(models.Ogretmen).filter(models.Ogretmen.id == ogretmen_id).first()
    if not ogretmen:
        raise HTTPException(status_code=404, detail="Öğretmen bulunamadı.")
    
    if current_user.akademi_adi and ogretmen.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait öğretmeni güncelleyemezsiniz.")

    if ogretmen_update.isim is not None:
        ogretmen.isim = ogretmen_update.isim
    if ogretmen_update.brans is not None:
        ogretmen.brans = ogretmen_update.brans
    if ogretmen_update.telefon is not None:
        ogretmen.telefon = ogretmen_update.telefon
    if ogretmen_update.eposta is not None:
        ogretmen.eposta = ogretmen_update.eposta
    if ogretmen_update.baslama_tarihi is not None:
        ogretmen.baslama_tarihi = ogretmen_update.baslama_tarihi
    if ogretmen_update.durum is not None:
        ogretmen.durum = ogretmen_update.durum
    if ogretmen_update.notlar is not None:
        ogretmen.notlar = ogretmen_update.notlar

    db.commit()
    db.refresh(ogretmen)
    return ogretmen

@app.delete("/ogretmenler/{ogretmen_id}", status_code=status.HTTP_200_OK)
def delete_ogretmen(
    ogretmen_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ogretmen = db.query(models.Ogretmen).filter(models.Ogretmen.id == ogretmen_id).first()
    if not ogretmen:
        raise HTTPException(status_code=404, detail="Öğretmen bulunamadı.")

    if current_user.akademi_adi and ogretmen.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait öğretmeni silemezsiniz.")

    db.delete(ogretmen)
    db.commit()
    return {"mesaj": "Öğretmen başarıyla silindi."}


# ==================== PERSONELLER ENDPOINTLERİ ====================
@app.get("/personeller/", response_model=List[schemas.PersonelResponse])
def get_personeller(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Personel)
    if current_user.akademi_adi:
        query = query.filter(models.Personel.akademi_adi == current_user.akademi_adi)
    return query.all()

@app.post("/personeller/", response_model=schemas.PersonelResponse, status_code=status.HTTP_201_CREATED)
def create_personel(
    personel: schemas.PersonelCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    yeni_personel = models.Personel(
        isim=personel.isim,
        unvan=personel.unvan,
        telefon=personel.telefon,
        eposta=personel.eposta,
        baslama_tarihi=personel.baslama_tarihi,
        durum=personel.durum,
        notlar=personel.notlar,
        akademi_adi=current_user.akademi_adi
    )
    db.add(yeni_personel)
    db.commit()
    db.refresh(yeni_personel)
    return yeni_personel

@app.put("/personeller/{personel_id}", response_model=schemas.PersonelResponse)
def update_personel(
    personel_id: int,
    personel_update: schemas.PersonelUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    personel = db.query(models.Personel).filter(models.Personel.id == personel_id).first()
    if not personel:
        raise HTTPException(status_code=404, detail="Personel bulunamadı.")
    
    if current_user.akademi_adi and personel.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait personeli güncelleyemezsiniz.")

    if personel_update.isim is not None:
        personel.isim = personel_update.isim
    if personel_update.unvan is not None:
        personel.unvan = personel_update.unvan
    if personel_update.telefon is not None:
        personel.telefon = personel_update.telefon
    if personel_update.eposta is not None:
        personel.eposta = personel_update.eposta
    if personel_update.baslama_tarihi is not None:
        personel.baslama_tarihi = personel_update.baslama_tarihi
    if personel_update.durum is not None:
        personel.durum = personel_update.durum
    if personel_update.notlar is not None:
        personel.notlar = personel_update.notlar

    db.commit()
    db.refresh(personel)
    return personel

@app.delete("/personeller/{personel_id}", status_code=status.HTTP_200_OK)
def delete_personel(
    personel_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    personel = db.query(models.Personel).filter(models.Personel.id == personel_id).first()
    if not personel:
        raise HTTPException(status_code=404, detail="Personel bulunamadı.")

    if current_user.akademi_adi and personel.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait personeli silemezsiniz.")

    db.delete(personel)
    db.commit()
    return {"mesaj": "Personel başarıyla silindi."}


# ==================== DEGERLENDIRMELER ENDPOINTLERİ ====================
@app.get("/degerlendirmeler/", response_model=List[schemas.DegerlendirmeResponse])
def get_degerlendirmeler(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Degerlendirme)
    if current_user.akademi_adi:
        query = query.filter(models.Degerlendirme.akademi_adi == current_user.akademi_adi)
    return query.all()

@app.post("/degerlendirmeler/", response_model=schemas.DegerlendirmeResponse, status_code=status.HTTP_201_CREATED)
def create_degerlendirme(
    deg: schemas.DegerlendirmeCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    yeni_deg = models.Degerlendirme(
        tur=deg.tur,
        calisan_id=deg.calisan_id,
        isim=deg.isim,
        unvan=deg.unvan,
        puan=deg.puan,
        notlar=deg.notlar,
        kategori=deg.kategori,
        akademi_adi=current_user.akademi_adi
    )
    db.add(yeni_deg)
    db.commit()
    db.refresh(yeni_deg)
    return yeni_deg

@app.put("/degerlendirmeler/{deg_id}", response_model=schemas.DegerlendirmeResponse)
def update_degerlendirme(
    deg_id: int,
    deg_update: schemas.DegerlendirmeUpdate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    deg = db.query(models.Degerlendirme).filter(models.Degerlendirme.id == deg_id).first()
    if not deg:
        raise HTTPException(status_code=404, detail="Değerlendirme bulunamadı.")
    
    if current_user.akademi_adi and deg.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait değerlendirmeyi güncelleyemezsiniz.")

    if deg_update.puan is not None:
        deg.puan = deg_update.puan
    if deg_update.notlar is not None:
        deg.notlar = deg_update.notlar
    if deg_update.kategori is not None:
        deg.kategori = deg_update.kategori

    db.commit()
    db.refresh(deg)
    return deg

@app.delete("/degerlendirmeler/{deg_id}", status_code=status.HTTP_200_OK)
def delete_degerlendirme(
    deg_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    deg = db.query(models.Degerlendirme).filter(models.Degerlendirme.id == deg_id).first()
    if not deg:
        raise HTTPException(status_code=404, detail="Değerlendirme bulunamadı.")

    if current_user.akademi_adi and deg.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Başka bir akademiye ait değerlendirmeyi silemezsiniz.")

    db.delete(deg)
    db.commit()
    return {"mesaj": "Değerlendirme başarıyla silindi."}


# ==================== DERSLİKLER ENDPOINTLERİ ====================
@app.get("/derslikler/", response_model=List[schemas.DerslikResponse])
def get_derslikler(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Derslik)
    if current_user.akademi_adi:
        query = query.filter(models.Derslik.akademi_adi == current_user.akademi_adi)
    return query.all()

@app.post("/derslikler/", response_model=schemas.DerslikResponse, status_code=status.HTTP_201_CREATED)
def create_derslik(
    item: schemas.DerslikCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    yeni_derslik = models.Derslik(
        ad=item.ad.strip(),
        kapasite=item.kapasite,
        akademi_adi=current_user.akademi_adi or "Test1"
    )
    db.add(yeni_derslik)
    db.commit()
    db.refresh(yeni_derslik)
    return yeni_derslik

@app.delete("/derslikler/{derslik_id}", status_code=status.HTTP_200_OK)
def delete_derslik(
    derslik_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    derslik = db.query(models.Derslik).filter(models.Derslik.id == derslik_id).first()
    if not derslik:
        raise HTTPException(status_code=404, detail="Derslik bulunamadı.")
    
    if current_user.akademi_adi and derslik.akademi_adi and derslik.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=403, detail="Bu dersliği silme yetkiniz yok.")
        
    db.query(models.DersProgrami).filter(models.DersProgrami.derslik_id == derslik_id).update({models.DersProgrami.derslik_id: None})
    db.query(models.Sinif).filter(models.Sinif.derslik_id == derslik_id).update({models.Sinif.derslik_id: None})
    db.delete(derslik)
    db.commit()
    return {"mesaj": "Derslik başarıyla silindi."}

# ==================== DERS PROGRAMI ENDPOINTLERİ ====================
@app.get("/ders-programi/", response_model=List[schemas.DersProgramiResponse])
def get_ders_programi(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.DersProgrami).join(models.DersProgrami.sinif).outerjoin(models.DersProgrami.derslik)
    if current_user.akademi_adi:
        query = query.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    program = query.options(
        joinedload(models.DersProgrami.sinif).joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci),
        joinedload(models.DersProgrami.derslik)
    ).all()
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)
    res = []
    for item in program:
        sinif_adi = item.sinif.sinif_adi if item.sinif else None
        derslik_adi = item.derslik.ad if item.derslik else None
        kategori = item.sinif.kategori if item.sinif else None
        ders_tipi = kat_tip_map.get((kategori or "").strip().lower(), "Grup")
        ogrenci_isimleri = get_sinif_ogrenci_isimleri(item.sinif)
        gorunen_ad = compute_sinif_gorunen_ad(sinif_adi or "", kategori, ders_tipi, ogrenci_isimleri) if sinif_adi else None
        res.append(schemas.DersProgramiResponse(
            id=item.id,
            sinif_id=item.sinif_id,
            gun=item.gun,
            baslangic_saati=item.baslangic_saati,
            bitis_saati=item.bitis_saati,
            ders_adi=item.ders_adi,
            ogretmen_adi=item.ogretmen_adi,
            renk=item.renk or "indigo",
            derslik_id=item.derslik_id,
            sinif_adi=sinif_adi,
            derslik_adi=derslik_adi,
            ders_tipi=ders_tipi,
            kategori=kategori,
            ogrenci_isimleri=ogrenci_isimleri,
            gorunen_ad=gorunen_ad
        ))
        
    # --- TELAFİ DERSLERİ (Current Week) ---
    import re
    from datetime import datetime, timedelta
    
    today = datetime.now()
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    
    y_query = db.query(models.Yoklama).filter(models.Yoklama.aciklama.like('%[TELAFİ DERSİ | Telafi Tarihi:%'))
    if current_user.akademi_adi:
        y_query = y_query.filter(models.Yoklama.akademi_adi == current_user.akademi_adi)
    
    yoklamalar = y_query.all()
    
    days_tr = {0: 'Pazartesi', 1: 'Salı', 2: 'Çarşamba', 3: 'Perşembe', 4: 'Cuma', 5: 'Cumartesi', 6: 'Pazar'}
    telafi_dersleri_dict = {}
    
    for y in yoklamalar:
        match = re.search(r'Telafi Tarihi:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})', y.aciklama or "")
        if match:
            telafi_date_str = match.group(1)
            try:
                telafi_date = datetime.strptime(telafi_date_str, '%Y-%m-%d')
                if start_of_week.date() <= telafi_date.date() <= end_of_week.date():
                    sinif_id = y.sinif_id
                    key = f"{sinif_id}_{telafi_date_str}"
                    if key not in telafi_dersleri_dict:
                        sinif = db.query(models.Sinif).options(
                            joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci)
                        ).filter(models.Sinif.id == sinif_id).first()
                        if sinif:
                            prog = db.query(models.DersProgrami).filter(models.DersProgrami.sinif_id == sinif_id).first()
                            baslangic = prog.baslangic_saati if prog and prog.baslangic_saati else "10:00"
                            bitis = prog.bitis_saati if prog and prog.bitis_saati else "11:00"
                            ogretmen = prog.ogretmen_adi if prog and prog.ogretmen_adi else "Bilinmiyor"
                            d_id = prog.derslik_id if prog else None
                            d_adi = prog.derslik.ad if prog and prog.derslik else None
                            s_kat = sinif.kategori
                            s_tip = kat_tip_map.get((s_kat or "").strip().lower(), "Grup")
                            s_ogr_isimleri = get_sinif_ogrenci_isimleri(sinif)
                            s_gorunen_ad = compute_sinif_gorunen_ad(sinif.sinif_adi, s_kat, s_tip, s_ogr_isimleri)
                            
                            # Fake ID avoiding collision with normal integers (using large negative offset)
                            fake_id = -int(y.id) - 100000 
                            
                            telafi_dersleri_dict[key] = schemas.DersProgramiResponse(
                                id=fake_id,
                                sinif_id=sinif_id,
                                gun=days_tr.get(telafi_date.weekday(), "Pazartesi"),
                                baslangic_saati=baslangic,
                                bitis_saati=bitis,
                                ders_adi=f"[TELAFİ] {s_gorunen_ad}",
                                ogretmen_adi=ogretmen,
                                renk="orange",
                                derslik_id=d_id,
                                sinif_adi=sinif.sinif_adi,
                                derslik_adi=d_adi,
                                ders_tipi=s_tip,
                                kategori=s_kat,
                                ogrenci_isimleri=s_ogr_isimleri,
                                gorunen_ad=s_gorunen_ad
                            )
            except Exception:
                pass
                
    for td in telafi_dersleri_dict.values():
        res.append(td)
        
    return res

@app.post("/ders-programi/", response_model=schemas.DersProgramiResponse, status_code=status.HTTP_201_CREATED)
def create_ders_programi(
    item: schemas.DersProgramiCreate, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    sinif_query = db.query(models.Sinif).options(
        joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci)
    ).filter(models.Sinif.id == item.sinif_id)
    if current_user.akademi_adi:
        sinif_query = sinif_query.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    sinif = sinif_query.first()
    if not sinif:
        raise HTTPException(status_code=404, detail="Sınıf bulunamadı.")

    if item.derslik_id:
        conflict = db.query(models.DersProgrami).filter(
            models.DersProgrami.derslik_id == item.derslik_id,
            models.DersProgrami.gun == item.gun.strip(),
            models.DersProgrami.baslangic_saati < item.bitis_saati.strip(),
            models.DersProgrami.bitis_saati > item.baslangic_saati.strip()
        ).first()
        if conflict:
            conflict_sinif = conflict.sinif.sinif_adi if conflict.sinif else "Bilinmeyen Sınıf"
            raise HTTPException(
                status_code=400, 
                detail=f"Çakışma! Bu derslik {conflict.gun} günü {conflict.baslangic_saati}-{conflict.bitis_saati} saatleri arasında '{conflict_sinif}' sınıfına ayrılmıştır."
            )

    yeni_ders = models.DersProgrami(
        sinif_id=item.sinif_id,
        gun=item.gun.strip(),
        baslangic_saati=item.baslangic_saati.strip(),
        bitis_saati=item.bitis_saati.strip(),
        ders_adi=item.ders_adi.strip() if item.ders_adi else sinif.sinif_adi,
        ogretmen_adi=item.ogretmen_adi.strip() if item.ogretmen_adi else None,
        renk=item.renk or "indigo",
        derslik_id=item.derslik_id
    )
    db.add(yeni_ders)
    db.commit()
    db.refresh(yeni_ders)

    if item.ogretmen_adi and item.ogretmen_adi.strip() and not sinif.ogretmen_adi:
        sinif.ogretmen_adi = item.ogretmen_adi.strip()
    db.commit()
    derslik_adi = db.query(models.Derslik).filter(models.Derslik.id == yeni_ders.derslik_id).first().ad if yeni_ders.derslik_id else None
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)
    ders_tipi = kat_tip_map.get((sinif.kategori or "").strip().lower(), "Grup")
    ogrenci_isimleri = get_sinif_ogrenci_isimleri(sinif)
    gorunen_ad = compute_sinif_gorunen_ad(sinif.sinif_adi, sinif.kategori, ders_tipi, ogrenci_isimleri)

    return schemas.DersProgramiResponse(
        id=yeni_ders.id,
        sinif_id=yeni_ders.sinif_id,
        gun=yeni_ders.gun,
        baslangic_saati=yeni_ders.baslangic_saati,
        bitis_saati=yeni_ders.bitis_saati,
        ders_adi=yeni_ders.ders_adi,
        ogretmen_adi=yeni_ders.ogretmen_adi,
        renk=yeni_ders.renk,
        derslik_id=yeni_ders.derslik_id,
        sinif_adi=sinif.sinif_adi,
        derslik_adi=derslik_adi,
        ders_tipi=ders_tipi,
        kategori=sinif.kategori,
        ogrenci_isimleri=ogrenci_isimleri,
        gorunen_ad=gorunen_ad
    )

@app.put("/ders-programi/{ders_id}", response_model=schemas.DersProgramiResponse)
def update_ders_programi(
    ders_id: int,
    item: schemas.DersProgramiCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ders = db.query(models.DersProgrami).filter(models.DersProgrami.id == ders_id).first()
    if not ders:
        raise HTTPException(status_code=404, detail="Ders programı kaydı bulunamadı.")

    sinif_query = db.query(models.Sinif).options(
        joinedload(models.Sinif.ogrenciler).joinedload(models.OgrenciSinif.ogrenci)
    ).filter(models.Sinif.id == item.sinif_id)
    if current_user.akademi_adi:
        sinif_query = sinif_query.filter(models.Sinif.akademi_adi == current_user.akademi_adi)
    sinif = sinif_query.first()
    if not sinif:
        raise HTTPException(status_code=404, detail="Sınıf bulunamadı.")

    if item.derslik_id:
        conflict = db.query(models.DersProgrami).filter(
            models.DersProgrami.id != ders_id,
            models.DersProgrami.derslik_id == item.derslik_id,
            models.DersProgrami.gun == item.gun.strip(),
            models.DersProgrami.baslangic_saati < item.bitis_saati.strip(),
            models.DersProgrami.bitis_saati > item.baslangic_saati.strip()
        ).first()
        if conflict:
            conflict_sinif = conflict.sinif.sinif_adi if conflict.sinif else "Bilinmeyen Sınıf"
            raise HTTPException(
                status_code=400,
                detail=f"Çakışma! Bu derslik {conflict.gun} günü {conflict.baslangic_saati}-{conflict.bitis_saati} saatleri arasında '{conflict_sinif}' sınıfına ayrılmıştır."
            )

    ders.sinif_id = item.sinif_id
    ders.gun = item.gun.strip()
    ders.baslangic_saati = item.baslangic_saati.strip()
    ders.bitis_saati = item.bitis_saati.strip()
    ders.ders_adi = item.ders_adi.strip() if item.ders_adi else sinif.sinif_adi
    ders.ogretmen_adi = item.ogretmen_adi.strip() if item.ogretmen_adi else None
    ders.renk = item.renk or "indigo"
    ders.derslik_id = item.derslik_id

    if item.ogretmen_adi and item.ogretmen_adi.strip() and not sinif.ogretmen_adi:
        sinif.ogretmen_adi = item.ogretmen_adi.strip()

    db.commit()
    db.refresh(ders)

    derslik_obj = db.query(models.Derslik).filter(models.Derslik.id == ders.derslik_id).first() if ders.derslik_id else None
    derslik_adi = derslik_obj.ad if derslik_obj else None
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)
    ders_tipi = kat_tip_map.get((sinif.kategori or "").strip().lower(), "Grup")
    ogrenci_isimleri = get_sinif_ogrenci_isimleri(sinif)
    gorunen_ad = compute_sinif_gorunen_ad(sinif.sinif_adi, sinif.kategori, ders_tipi, ogrenci_isimleri)

    return schemas.DersProgramiResponse(
        id=ders.id,
        sinif_id=ders.sinif_id,
        gun=ders.gun,
        baslangic_saati=ders.baslangic_saati,
        bitis_saati=ders.bitis_saati,
        ders_adi=ders.ders_adi,
        ogretmen_adi=ders.ogretmen_adi,
        renk=ders.renk,
        derslik_id=ders.derslik_id,
        sinif_adi=sinif.sinif_adi,
        derslik_adi=derslik_adi,
        ders_tipi=ders_tipi,
        kategori=sinif.kategori,
        ogrenci_isimleri=ogrenci_isimleri,
        gorunen_ad=gorunen_ad
    )

@app.delete("/ders-programi/{ders_id}", status_code=status.HTTP_200_OK)
def delete_ders_programi(
    ders_id: int, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    ders = db.query(models.DersProgrami).options(joinedload(models.DersProgrami.sinif)).filter(models.DersProgrami.id == ders_id).first()
    if not ders:
        raise HTTPException(status_code=404, detail="Ders bulunamadı.")
    if current_user.akademi_adi and ders.sinif and ders.sinif.akademi_adi != current_user.akademi_adi:
        raise HTTPException(status_code=404, detail="Ders bulunamadı.")
    db.delete(ders)
    db.commit()
    return {"mesaj": "Ders programı kaydı silindi."}


# ==================== YOKLAMA ENDPOINTLERİ ====================
@app.get("/yoklama/", response_model=List[schemas.YoklamaResponse])
def get_yoklama(
    sinif_id: Optional[int] = Query(None),
    tarih: Optional[str] = Query(None), # YYYY-MM-DD
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    query = db.query(models.Yoklama).options(
        joinedload(models.Yoklama.ogrenci),
        joinedload(models.Yoklama.sinif)
    )

    if current_user.akademi_adi:
        query = query.filter(models.Yoklama.akademi_adi == current_user.akademi_adi)

    if sinif_id is not None:
        query = query.filter(models.Yoklama.sinif_id == sinif_id)

    if tarih:
        try:
            start_date = datetime.strptime(tarih, "%Y-%m-%d")
            end_date = start_date + timedelta(days=1)
            query = query.filter(
                models.Yoklama.tarih >= start_date,
                models.Yoklama.tarih < end_date
            )
        except Exception:
            raise HTTPException(status_code=400, detail="Geçersiz tarih formatı (YYYY-MM-DD olmalı).")

    yoklamalar = query.order_by(models.Yoklama.tarih.desc()).all()
    kat_tip_map = get_kategori_tip_map(db, current_user.akademi_adi)

    res = []
    for y in yoklamalar:
        o_name = f"{y.ogrenci.isim} {y.ogrenci.soyisim}" if y.ogrenci else None
        s_name = y.sinif.sinif_adi if y.sinif else None
        s_kat = y.sinif.kategori if y.sinif else None
        s_tip = kat_tip_map.get((s_kat or "").strip().lower(), "Grup")
        res.append(schemas.YoklamaResponse(
            id=y.id,
            ogrenci_id=y.ogrenci_id,
            sinif_id=y.sinif_id,
            tarih=y.tarih,
            durum=y.durum,
            aciklama=y.aciklama,
            ogrenci_adi=o_name,
            sinif_adi=s_name,
            ders_tipi=s_tip,
            kategori=s_kat
        ))
    return res

@app.post("/yoklama/toplu", status_code=status.HTTP_200_OK)
def save_yoklama_toplu(
    background_tasks: BackgroundTasks,
    req: schemas.YoklamaSaveRequest, 
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    try:
        target_date = datetime.strptime(req.tarih, "%Y-%m-%d")
    except Exception:
        target_date = datetime.utcnow()

    start_date = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0)
    end_date = start_date + timedelta(days=1)

    # Mevcut yoklamaları getir
    existing_query = db.query(models.Yoklama).filter(
        models.Yoklama.sinif_id == req.sinif_id,
        models.Yoklama.tarih >= start_date,
        models.Yoklama.tarih < end_date
    )
    if current_user.akademi_adi:
        existing_query = existing_query.filter(models.Yoklama.akademi_adi == current_user.akademi_adi)
    existing = existing_query.all()

    existing_map = {y.ogrenci_id: y for y in existing}
    
    ak_name = current_user.akademi_adi or "Test1"
    akademi = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
    sinif_obj = db.query(models.Sinif).filter(models.Sinif.id == req.sinif_id).first()
    kat_tip_map = get_kategori_tip_map(db, ak_name)
    is_ozel = bool(sinif_obj and kat_tip_map.get((sinif_obj.kategori or "").strip().lower(), "Grup") == "Özel")

    for item in req.yoklamalar:
        aciklama_val = item.aciklama.strip() if item.aciklama and item.aciklama.strip() else None
        is_newly_absent = False
        
        if item.ogrenci_id in existing_map:
            # Güncelle
            rec = existing_map[item.ogrenci_id]
            old_deducted = yoklama_deducts_credit(rec.durum, is_ozel)
            new_deducted = yoklama_deducts_credit(item.durum, is_ozel)
            if rec.durum != "Gelmedi" and item.durum == "Gelmedi":
                is_newly_absent = True
            rec.durum = item.durum
            rec.aciklama = aciklama_val

            if old_deducted != new_deducted:
                ogrenci_sinif = db.query(models.OgrenciSinif).filter(
                    models.OgrenciSinif.ogrenci_id == item.ogrenci_id,
                    models.OgrenciSinif.sinif_id == req.sinif_id
                ).first()
                if ogrenci_sinif:
                    ogrenci_sinif.kalan_ders_hakki += 1 if old_deducted else -1
        else:
            # Yeni Ekle: Grup dersinde her durumda hak eksilir; özel derste Mazeretli/Ertelendi hak düşmez
            if item.durum == "Gelmedi":
                is_newly_absent = True
            new_rec = models.Yoklama(
                ogrenci_id=item.ogrenci_id,
                sinif_id=req.sinif_id,
                tarih=start_date,
                durum=item.durum,
                aciklama=aciklama_val,
                akademi_adi=current_user.akademi_adi or "Test1"
            )
            db.add(new_rec)

            if yoklama_deducts_credit(item.durum, is_ozel):
                ogrenci_sinif = db.query(models.OgrenciSinif).filter(
                    models.OgrenciSinif.ogrenci_id == item.ogrenci_id,
                    models.OgrenciSinif.sinif_id == req.sinif_id
                ).first()

                if ogrenci_sinif:
                    ogrenci_sinif.kalan_ders_hakki -= 1
        
        # WhatsApp Devamsızlık Bildirimi
        if is_newly_absent and akademi and akademi.msg_devamsizlik and akademi.is_msg_devamsizlik_active:
            ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == item.ogrenci_id).first()
            if ogrenci and ogrenci.telefon:
                try:
                    mesaj = akademi.msg_devamsizlik.format(
                        isim=ogrenci.isim, 
                        soyisim=ogrenci.soyisim, 
                        tarih=req.tarih
                    )
                    background_tasks.add_task(
                        send_whatsapp_message, 
                        ogrenci.telefon, 
                        mesaj, 
                        akademi.whatsapp_provider, 
                        akademi.whatsapp_api_key, 
                        akademi.whatsapp_phone_number
                    )
                except Exception:
                    pass

    db.commit()
    return {"mesaj": "Yoklama başarıyla kaydedildi.", "kayit_sayisi": len(req.yoklamalar)}

@app.delete("/yoklama/oturum", status_code=status.HTTP_200_OK)
def delete_yoklama_oturum(
    sinif_id: int = Query(...),
    tarih: str = Query(...), # YYYY-MM-DD
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    try:
        start_date = datetime.strptime(tarih, "%Y-%m-%d")
        end_date = start_date + timedelta(days=1)
    except Exception:
        raise HTTPException(status_code=400, detail="Geçersiz tarih formatı (YYYY-MM-DD olmalı).")

    existing_query = db.query(models.Yoklama).filter(
        models.Yoklama.sinif_id == sinif_id,
        models.Yoklama.tarih >= start_date,
        models.Yoklama.tarih < end_date
    )
    if current_user.akademi_adi:
        existing_query = existing_query.filter(models.Yoklama.akademi_adi == current_user.akademi_adi)
    existing = existing_query.all()

    ak_name = current_user.akademi_adi or "Test1"
    sinif_obj = db.query(models.Sinif).filter(models.Sinif.id == sinif_id).first()
    kat_tip_map = get_kategori_tip_map(db, ak_name)
    is_ozel = bool(sinif_obj and kat_tip_map.get((sinif_obj.kategori or "").strip().lower(), "Grup") == "Özel")

    for y in existing:
        if yoklama_deducts_credit(y.durum, is_ozel):
            ogrenci_sinif = db.query(models.OgrenciSinif).filter(
                models.OgrenciSinif.ogrenci_id == y.ogrenci_id,
                models.OgrenciSinif.sinif_id == sinif_id
            ).first()

            if ogrenci_sinif:
                ogrenci_sinif.kalan_ders_hakki += 1

        db.delete(y)

    db.commit()
    return {"mesaj": "Yoklama oturumu silindi.", "silinen_sayi": len(existing)}


# ==================== WHATSAPP OTOMASYON JOBS ====================
@app.post("/jobs/daily-reminders", tags=["Jobs"])
def run_daily_reminders(
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    return {"status": "disabled", "message": "Otomatik gönderim kapatıldı. WhatsApp Web yarı-otomatik modu aktiftir."}

    """
    Yarınki dersleri bulup, öğrencilere WhatsApp üzerinden hatırlatma mesajı gönderir.
    Bu endpoint cron job vb. araçlarla günde 1 kez tetiklenmelidir.
    """
    tomorrow = datetime.now() + timedelta(days=1)
    gunler = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]
    yarin_gun_str = gunler[tomorrow.weekday()]
    
    # Yarınki dersleri bul
    yarin_dersleri = db.query(models.DersProgrami).filter(models.DersProgrami.gun == yarin_gun_str).all()
    
    akademi_cache = {}
    
    mesaj_gonderilenler = 0
    for ders in yarin_dersleri:
        # Sınıftaki öğrencileri bul
        ogrenci_siniflar = db.query(models.OgrenciSinif).filter(models.OgrenciSinif.sinif_id == ders.sinif_id).all()
        
        for os_relation in ogrenci_siniflar:
            ogrenci = os_relation.ogrenci
            if ogrenci and ogrenci.telefon and ogrenci.durum == "Aktif":
                ders_adi = ders.ders_adi or "Ders"
                
                # Get academy whatsapp credentials
                ak_name = ogrenci.akademi_adi or "Test1"
                if ak_name not in akademi_cache:
                    akademi_cache[ak_name] = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
                
                ak_record = akademi_cache.get(ak_name)
                
                if ak_record and ak_record.msg_ders_hatirlatma and ak_record.is_msg_ders_hatirlatma_active:
                    try:
                        mesaj = ak_record.msg_ders_hatirlatma.format(
                            isim=ogrenci.isim,
                            soyisim=ogrenci.soyisim,
                            ders_adi=ders_adi,
                            gun=yarin_gun_str,
                            saat=ders.baslangic_saati
                        )
                        background_tasks.add_task(
                            send_whatsapp_message, 
                            ogrenci.telefon, 
                            mesaj,
                            ak_record.whatsapp_provider,
                            ak_record.whatsapp_api_key,
                            ak_record.whatsapp_phone_number
                        )
                        mesaj_gonderilenler += 1
                    except Exception:
                        pass
                
        # Öğretmene Hatırlatma Gönder
        if ders.ogretmen_adi:
            ogretmen = db.query(models.Ogretmen).filter(
                models.Ogretmen.isim == ders.ogretmen_adi,
                models.Ogretmen.akademi_adi == (ders.akademi_adi or "Test1")
            ).first()
            
            if ogretmen and ogretmen.telefon and ogretmen.durum == "Aktif":
                ak_name = ogretmen.akademi_adi or "Test1"
                if ak_name not in akademi_cache:
                    akademi_cache[ak_name] = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
                
                ak_record = akademi_cache.get(ak_name)
                if ak_record and getattr(ak_record, 'msg_ogretmen_hatirlatma', None) and getattr(ak_record, 'is_msg_ogretmen_hatirlatma_active', False):
                    try:
                        mesaj = ak_record.msg_ogretmen_hatirlatma.format(
                            ogretmen_adi=ogretmen.isim,
                            ders_adi=ders.ders_adi or "Ders",
                            tarih=yarin_gun_str,
                            saat=ders.baslangic_saati
                        )
                        background_tasks.add_task(
                            send_whatsapp_message, 
                            ogretmen.telefon, 
                            mesaj,
                            ak_record.whatsapp_provider,
                            ak_record.whatsapp_api_key,
                            ak_record.whatsapp_phone_number
                        )
                        mesaj_gonderilenler += 1
                    except Exception:
                        pass
                
    return {
        "status": "success", 
        "target_day": yarin_gun_str, 
        "queued_messages": mesaj_gonderilenler,
        "message": f"Yarınki ({yarin_gun_str}) {len(yarin_dersleri)} ders için toplam {mesaj_gonderilenler} öğrenciye hatırlatma mesajı kuyruğa eklendi."
    }

@app.post("/jobs/daily-celebrations")
def run_celebrations(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    return {"status": "disabled", "message": "Otomatik gönderim kapatıldı. WhatsApp Web yarı-otomatik modu aktiftir."}
    bugun = datetime.now()
    bugun_ay_gun = bugun.strftime("%m-%d") # Ornegin "08-10"
    
    # Ozel Gun Kontrolu
    ozel_gunler = {
        "01-01": "Yılbaşı",
        "04-23": "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı",
        "05-01": "1 Mayıs Emek ve Dayanışma Günü",
        "05-19": "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı",
        "07-15": "15 Temmuz Demokrasi ve Milli Birlik Günü",
        "08-30": "30 Ağustos Zafer Bayramı",
        "10-29": "29 Ekim Cumhuriyet Bayramı"
    }
    
    bugun_ozel_gun_mu = ozel_gunler.get(bugun_ay_gun)
    
    aktif_ogrenciler = db.query(models.Ogrenci).filter(
        models.Ogrenci.durum == "Aktif",
        models.Ogrenci.telefon != None
    ).all()
    
    akademi_cache = {}
    mesaj_sayisi = 0
    
    for ogrenci in aktif_ogrenciler:
        ak_name = ogrenci.akademi_adi or "Test1"
        if ak_name not in akademi_cache:
            akademi_cache[ak_name] = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
            
        ak_record = akademi_cache.get(ak_name)
        if not ak_record:
            continue
            
        # 1. Dogum Gunu Kontrolu
        if ogrenci.dogum_tarihi:
            try:
                # dogum_tarihi format "YYYY-MM-DD"
                dt_parts = ogrenci.dogum_tarihi.split("-")
                if len(dt_parts) >= 3:
                    o_ay_gun = f"{dt_parts[1]}-{dt_parts[2]}"
                    if o_ay_gun == bugun_ay_gun:
                        if ak_record.msg_dogum_gunu and ak_record.is_msg_dogum_gunu_active:
                            try:
                                d_mesaj = ak_record.msg_dogum_gunu.format(isim=ogrenci.isim, soyisim=ogrenci.soyisim)
                                background_tasks.add_task(send_whatsapp_message, ogrenci.telefon, d_mesaj, ak_record.whatsapp_provider, ak_record.whatsapp_api_key, ak_record.whatsapp_phone_number)
                                mesaj_sayisi += 1
                            except Exception:
                                pass
            except Exception:
                pass
                
        # 2. Ozel Gun Kontrolu
        if bugun_ozel_gun_mu and ak_record.msg_ozel_gun and ak_record.is_msg_ozel_gun_active:
            try:
                o_mesaj = ak_record.msg_ozel_gun.format(isim=ogrenci.isim, soyisim=ogrenci.soyisim, ozel_gun_adi=bugun_ozel_gun_mu)
                background_tasks.add_task(send_whatsapp_message, ogrenci.telefon, o_mesaj, ak_record.whatsapp_provider, ak_record.whatsapp_api_key, ak_record.whatsapp_phone_number)
                mesaj_sayisi += 1
            except Exception:
                pass
                
    return {
        "status": "success",
        "message": f"Kutlama ve özel gün işlemleri tamamlandı. {mesaj_sayisi} mesaj sıraya alındı."
    }

@app.post("/jobs/payment-reminders")
def run_payment_reminders(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    return {"status": "disabled", "message": "Otomatik gönderim kapatıldı. WhatsApp Web yarı-otomatik modu aktiftir."}
    bugun = datetime.now()
    bugun_baslangic = datetime(bugun.year, bugun.month, bugun.day)
    bugun_bitis = bugun_baslangic + timedelta(days=1)
    
    gecen_hafta_baslangic = bugun_baslangic - timedelta(days=7)
    gecen_hafta_bitis = gecen_hafta_baslangic + timedelta(days=1)

    bekleyen_odemeler = db.query(models.Odeme).filter(
        models.Odeme.durum.in_(["Bekliyor", "Gecikti"])
    ).all()
    
    akademi_cache = {}
    mesaj_sayisi = 0
    
    for odeme in bekleyen_odemeler:
        if not odeme.tarih:
            continue
            
        is_today = bugun_baslangic <= odeme.tarih < bugun_bitis
        is_week_ago = gecen_hafta_baslangic <= odeme.tarih < gecen_hafta_bitis
        
        if not (is_today or is_week_ago):
            continue
            
        ogrenci = db.query(models.Ogrenci).filter(models.Ogrenci.id == odeme.ogrenci_id).first()
        if not ogrenci or not ogrenci.telefon or ogrenci.durum != "Aktif":
            continue
            
        ak_name = odeme.akademi_adi or "Test1"
        if ak_name not in akademi_cache:
            akademi_cache[ak_name] = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
            
        ak_record = akademi_cache.get(ak_name)
        if not ak_record or not ak_record.msg_odeme_hatirlatma or not ak_record.is_msg_odeme_hatirlatma_active:
            continue
            
        try:
            vade_str = odeme.tarih.strftime("%d.%m.%Y")
            mesaj = ak_record.msg_odeme_hatirlatma.format(
                isim=ogrenci.isim, 
                soyisim=ogrenci.soyisim, 
                tutar=odeme.tutar,
                vade=vade_str
            )
            background_tasks.add_task(
                send_whatsapp_message, 
                ogrenci.telefon, 
                mesaj, 
                ak_record.whatsapp_provider, 
                ak_record.whatsapp_api_key, 
                ak_record.whatsapp_phone_number
            )
            mesaj_sayisi += 1
        except Exception:
            pass
            
    return {
        "status": "success",
        "message": f"Ödeme hatırlatma işlemleri tamamlandı. {mesaj_sayisi} mesaj sıraya alındı."
    }


# --- WHATSAPP BULK SEND ENDPOINT ---
def background_send_whatsapp_messages(akademi_adi: str, request: schemas.WhatsAppBulkRequest):
    db = SessionLocal()
    try:
        akademi = db.query(models.Akademi).filter(models.Akademi.name == akademi_adi).first()
        if not akademi:
            return

        query = db.query(models.Ogrenci).filter(
            models.Ogrenci.akademi_adi == akademi_adi,
            models.Ogrenci.durum == 'Aktif'
        )

        if request.target_type == 'sinif' and request.target_ids:
            query = query.join(models.OgrenciSinif).join(models.Sinif).filter(
                models.Sinif.sinif_adi.in_(request.target_ids)
            )
        elif request.target_type == 'kisi' and request.target_ids:
            query = query.filter(models.Ogrenci.id.in_([int(i) for i in request.target_ids]))

        ogrenciler = query.all()
        
        for ogrenci in ogrenciler:
            phone = ogrenci.telefon
            if ogrenci.birincil_veli == "Anne" and ogrenci.anne_telefon:
                phone = ogrenci.anne_telefon
            elif ogrenci.birincil_veli == "Baba" and ogrenci.baba_telefon:
                phone = ogrenci.baba_telefon
            elif ogrenci.birincil_veli == "Diğer" and getattr(ogrenci, "diger_telefon", None):
                phone = ogrenci.diger_telefon
            
            if phone:
                try:
                    send_whatsapp_message(
                        phone_number=phone,
                        message=request.message,
                        provider=akademi.whatsapp_provider,
                        api_key=akademi.whatsapp_api_key,
                        phone_id=akademi.whatsapp_phone_number
                    )
                except Exception as e:
                    print(f"Error sending message to {phone}: {e}")
    finally:
        db.close()

@app.post("/whatsapp/toplu-gonder")
def bulk_send_whatsapp(
    request: schemas.WhatsAppBulkRequest,
    background_tasks: BackgroundTasks,
    current_user: models.Kullanici = Depends(get_current_user)
):
    if not current_user.akademi_adi:
        raise HTTPException(status_code=400, detail="Akademi bulunamadı.")
    
    background_tasks.add_task(background_send_whatsapp_messages, current_user.akademi_adi, request)
    return {"message": "Toplu mesajlar sıraya eklendi."}



# ==================== SENE SONU ARŞİVİ ====================
import json
from fastapi.encoders import jsonable_encoder

@app.post("/api/arsiv/sezon-sonu")
def sezon_sonu_devri(
    arsiv_req: schemas.SezonArsiviCreate,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if current_user.rol != "Yönetici":
        raise HTTPException(status_code=403, detail="Bu işlem için Yönetici yetkisi gereklidir.")
    
    akademi_adi = current_user.akademi_adi
    if not akademi_adi:
        raise HTTPException(status_code=400, detail="Akademi bulunamadı.")
        
    # 1. Mevcut verileri topla
    ogrenciler = db.query(models.Ogrenci).filter(models.Ogrenci.akademi_adi == akademi_adi).all()
    sinif_kategorileri = db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == akademi_adi).all()
    siniflar = db.query(models.Sinif).options(joinedload(models.Sinif.derslik)).filter(models.Sinif.akademi_adi == akademi_adi).all()
    odemeler = db.query(models.Odeme).filter(models.Odeme.akademi_adi == akademi_adi).all()
    yoklamalar = db.query(models.Yoklama).filter(models.Yoklama.akademi_adi == akademi_adi).all()
    ders_programlari = db.query(models.DersProgrami).options(
        joinedload(models.DersProgrami.sinif),
        joinedload(models.DersProgrami.derslik)
    ).join(models.Sinif).filter(models.Sinif.akademi_adi == akademi_adi).all()
    ogrenci_siniflar = db.query(models.OgrenciSinif).join(models.Sinif).filter(models.Sinif.akademi_adi == akademi_adi).all()
    
    # Hepsini tek bir dict içine koyalım
    dump_data = {
        "ogrenciler": [
            {
                "id": o.id, "isim": o.isim, "soyisim": o.soyisim, "tc": o.tc,
                "dogum_tarihi": getattr(o, "dogum_tarihi", None),
                "meslek": getattr(o, "meslek", None),
                "notlar": getattr(o, "notlar", None),
                "birincil_veli": getattr(o, "birincil_veli", "Kendisi"),
                "telefon": o.telefon, "eposta": getattr(o, "eposta", None),
                "durum": getattr(o, "durum", "Aktif"),
                "bakiye": o.bakiye, "kayit_tarihi": str(o.kayit_tarihi),
                "anne_isim": getattr(o, "anne_isim", None),
                "anne_meslek": getattr(o, "anne_meslek", None),
                "anne_telefon": getattr(o, "anne_telefon", None),
                "baba_isim": getattr(o, "baba_isim", None),
                "baba_meslek": getattr(o, "baba_meslek", None),
                "baba_telefon": getattr(o, "baba_telefon", None),
                "diger_isim": getattr(o, "diger_isim", None),
                "diger_yakinlik": getattr(o, "diger_yakinlik", None),
                "diger_meslek": getattr(o, "diger_meslek", None),
                "diger_telefon": getattr(o, "diger_telefon", None),
            } for o in ogrenciler
        ],
        "sinif_kategorileri": [
            {
                "id": k.id,
                "ad": k.ad,
                "ders_tipi": getattr(k, "ders_tipi", "Grup") or "Grup"
            } for k in sinif_kategorileri
        ],
        "odemeler": [
            {
                "id": od.id, "ogrenci_id": od.ogrenci_id, "tutar": od.tutar,
                "tarih": str(od.tarih), "odeme_yontemi": od.odeme_yontemi,
                "durum": od.durum, "aciklama": od.aciklama,
                "sinif_adi": getattr(od, 'sinif_adi', None),
                "odeme_turu": getattr(od, 'odeme_turu', 'Kurs Ücreti'),
                "odeme_periyodu": getattr(od, 'odeme_periyodu', 'Aylık'),
                "taksit_sayisi": getattr(od, 'taksit_sayisi', 1),
                "taksit_no": getattr(od, 'taksit_no', 1)
            } for od in odemeler
        ], 
        "siniflar": [
            {
                "id": s.id,
                "sinif_adi": s.sinif_adi,
                "kategori": getattr(s, "kategori", None),
                "kapasite": getattr(s, "kapasite", 20),
                "ogretmen_adi": getattr(s, "ogretmen_adi", None),
                "derslik_id": getattr(s, "derslik_id", None),
                "derslik_adi": getattr(s.derslik, "ad", None) if getattr(s, "derslik", None) else None,
            } for s in siniflar
        ],
        "ogrenci_siniflar": [
            {
                "ogrenci_id": osin.ogrenci_id,
                "sinif_id": osin.sinif_id,
                "kalan_ders_hakki": getattr(osin, "kalan_ders_hakki", 0),
                "burslu": bool(getattr(osin, "burslu", False)),
            } for osin in ogrenci_siniflar
        ],
        "yoklamalar": [
            {
                "id": y.id, "ogrenci_id": y.ogrenci_id, "sinif_id": y.sinif_id,
                "tarih": str(y.tarih), "durum": y.durum, "aciklama": y.aciklama
            } for y in yoklamalar
        ],
        "ders_programlari": [
            {
                "id": dp.id, "sinif_id": dp.sinif_id, "gun": dp.gun,
                "baslangic_saati": str(dp.baslangic_saati), "bitis_saati": str(dp.bitis_saati),
                "ders_adi": dp.ders_adi, "renk": getattr(dp, 'renk', 'indigo'),
                "ogretmen_adi": getattr(dp, 'ogretmen_adi', None),
                "sinif_adi": getattr(dp.sinif, 'sinif_adi', None) if getattr(dp, 'sinif', None) else None,
                "derslik_adi": getattr(dp.derslik, 'ad', None) if getattr(dp, 'derslik', None) else None,
                "derslik_id": getattr(dp, 'derslik_id', None)
            } for dp in ders_programlari
        ]
    }
    
    veri_dump_str = json.dumps(dump_data, ensure_ascii=False)
    
    # 2. Arşive kaydet
    yeni_arsiv = models.SezonArsivi(
        akademi_adi=akademi_adi,
        sezon_adi=arsiv_req.sezon_adi,
        veri_dump=veri_dump_str
    )
    db.add(yeni_arsiv)
    
    # 3. Mevcut verileri sil / sıfırla (Toplu Silme ile çok daha hızlı)
    if ders_programlari:
        db.query(models.DersProgrami).filter(models.DersProgrami.id.in_([dp.id for dp in ders_programlari])).delete(synchronize_session=False)
    if yoklamalar:
        db.query(models.Yoklama).filter(models.Yoklama.id.in_([y.id for y in yoklamalar])).delete(synchronize_session=False)
    if odemeler:
        db.query(models.Odeme).filter(models.Odeme.id.in_([od.id for od in odemeler])).delete(synchronize_session=False)
    if ogrenci_siniflar:
        db.query(models.OgrenciSinif).filter(models.OgrenciSinif.id.in_([os.id for os in ogrenci_siniflar])).delete(synchronize_session=False)
    if siniflar:
        db.query(models.Sinif).filter(models.Sinif.id.in_([s.id for s in siniflar])).delete(synchronize_session=False)
        
    # Öğrenci bakiyelerini sıfırla
    for o in ogrenciler:
        o.bakiye = 0.0
        
    db.commit()
    
    return {"message": f"{arsiv_req.sezon_adi} sezonu başarıyla arşivlendi ve sistem yeni sezona hazırlandı."}

@app.get("/api/arsiv/sezonlar", response_model=List[schemas.SezonArsiviResponse])
def get_sezonlar(
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    return db.query(models.SezonArsivi).filter(models.SezonArsivi.akademi_adi == current_user.akademi_adi).order_by(models.SezonArsivi.olusturulma_tarihi.desc()).all()

@app.get("/api/arsiv/sezonlar/{arsiv_id}", response_model=schemas.SezonArsiviDetailResponse)
def get_sezon_detay(
    arsiv_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    arsiv = db.query(models.SezonArsivi).filter(
        models.SezonArsivi.id == arsiv_id,
        models.SezonArsivi.akademi_adi == current_user.akademi_adi
    ).first()
    if not arsiv:
        raise HTTPException(status_code=404, detail="Arşiv bulunamadı.")
    return arsiv

@app.delete("/api/arsiv/sezonlar/{arsiv_id}")
def delete_sezon_arsivi(
    arsiv_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if current_user.rol != "Yönetici":
        raise HTTPException(status_code=403, detail="Bu işlem için Yönetici yetkisi gereklidir.")
    arsiv = db.query(models.SezonArsivi).filter(
        models.SezonArsivi.id == arsiv_id,
        models.SezonArsivi.akademi_adi == current_user.akademi_adi
    ).first()
    if not arsiv:
        raise HTTPException(status_code=404, detail="Arşiv bulunamadı.")
    sezon_adi = arsiv.sezon_adi
    db.delete(arsiv)
    db.commit()
    return {"message": f'"{sezon_adi}" sezon arşivi kalıcı olarak silindi.'}


class SetupPinRequest(BaseModel):
    pin: str

class SetupQuickLoginRequest(BaseModel):
    akademi_adi: str

@app.post("/api/setup/verify-pin")
@limiter.limit("5/minute")
def verify_setup_pin_endpoint(request: Request, data: SetupPinRequest):
    expected = (settings.SETUP_PIN or "").strip()
    provided = (data.pin or "").strip()
    if not expected or not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=403, detail="Kurulum yetkili şifresi hatalı! Erişim engellendi.")
    return {"valid": True}

@app.post("/api/setup/quick-login", response_model=schemas.TokenResponse)
@limiter.limit("10/minute")
def setup_quick_login(
    request: Request,
    data: SetupQuickLoginRequest,
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    ak_name = (data.akademi_adi or "").strip()
    if not ak_name:
        raise HTTPException(status_code=400, detail="Akademi adı zorunludur.")
    ak = db.query(models.Akademi).filter(models.Akademi.name == ak_name).first()
    if not ak:
        raise HTTPException(status_code=404, detail="Akademi bulunamadı.")
    super_admin = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == "doruk").first()
    if not super_admin:
        raise HTTPException(status_code=404, detail="Süper yönetici hesabı bulunamadı.")

    super_admin.akademi_adi = ak_name
    db.commit()
    db.refresh(super_admin)

    token_data = {
        "sub": super_admin.kullanici_adi,
        "rol": super_admin.rol,
        "akademi_adi": ak_name
    }
    access_token = create_access_token(data=token_data)
    refresh_token = create_refresh_token(data=token_data)
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": super_admin
    }

@app.post("/api/backup/setup_pin")
@limiter.limit("5/minute")
def manual_backup_setup(request: Request, data: SetupPinRequest):
    expected = (settings.SETUP_PIN or "").strip()
    provided = (data.pin or "").strip()
    if not expected or not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=403, detail="Yetkisiz erişim")
    try:
        backup_all_to_sheets(raise_on_error=True)
        return {"message": "Yedekleme başarıyla tamamlandı ve Google Sheets tablosu güncellendi."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Yedekleme hatası: {str(e)}")

# --- MANUEL YEDEKLEME ---
@app.post("/api/backup/manual")
def manual_backup(
    current_user: models.Kullanici = Depends(get_current_user)
):
    rol_lower = (current_user.rol or "").lower()
    if current_user.kullanici_adi != "doruk" and "yönetici" not in rol_lower and "yonetici" not in rol_lower and "admin" not in rol_lower:
        raise HTTPException(status_code=403, detail="Bu işlem için Yönetici yetkisi gereklidir.")
    try:
        backup_all_to_sheets(raise_on_error=True)
        return {"message": "Yedekleme başarıyla tamamlandı ve Google Sheets tablosu güncellendi!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Yedekleme hatası: {str(e)}")

# --- GOOGLE SHEETS BACKUP SCHEDULER ---
# Scheduler kodları run_scheduler.py dosyasına taşınmıştır.

from datetime import datetime

def safe_parse_date(date_str):
    if not date_str or str(date_str) == "None":
        return datetime.now()
    s = str(date_str).strip()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(s.split(".")[0], fmt)
        except Exception:
            pass
    try:
        return datetime.strptime(s.split(" ")[0], "%Y-%m-%d")
    except Exception:
        return datetime.now()

def safe_parse_time(time_str):
    if not time_str or str(time_str) == "None":
        return "09:00"
    try:
        time_part = str(time_str).strip().split(" ")[0]
        parts = time_part.split(":")
        if len(parts) >= 2:
            return f"{int(parts[0]):02d}:{int(parts[1]):02d}"
        return time_part
    except Exception:
        return "09:00"

@app.post("/api/arsiv/geri-al/{arsiv_id}")
def sezon_geri_al(
    arsiv_id: int,
    db: Session = Depends(get_db),
    current_user: models.Kullanici = Depends(get_current_user)
):
    if current_user.rol != "Yönetici":
        raise HTTPException(status_code=403, detail="Bu işlem için Yönetici yetkisi gereklidir.")
    
    akademi_adi = current_user.akademi_adi
    if not akademi_adi:
        raise HTTPException(status_code=400, detail="Akademi bulunamadı.")
        
    arsiv = db.query(models.SezonArsivi).filter(
        models.SezonArsivi.id == arsiv_id, 
        models.SezonArsivi.akademi_adi == akademi_adi
    ).first()
    
    if not arsiv:
        raise HTTPException(status_code=404, detail="Arşiv bulunamadı.")
        
    try:
        dump_data = json.loads(arsiv.veri_dump)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Arşiv verisi okunamadı.")
        
    # 1. Mevcut verileri sil (temizle)
    db.query(models.DersProgrami).filter(models.DersProgrami.sinif_id.in_(
        db.query(models.Sinif.id).filter(models.Sinif.akademi_adi == akademi_adi)
    )).delete(synchronize_session=False)
    
    db.query(models.Yoklama).filter(models.Yoklama.akademi_adi == akademi_adi).delete(synchronize_session=False)
    db.query(models.Odeme).filter(models.Odeme.akademi_adi == akademi_adi).delete(synchronize_session=False)
    db.query(models.OgrenciSinif).filter(models.OgrenciSinif.sinif_id.in_(
        db.query(models.Sinif.id).filter(models.Sinif.akademi_adi == akademi_adi)
    )).delete(synchronize_session=False)
    db.query(models.Sinif).filter(models.Sinif.akademi_adi == akademi_adi).delete(synchronize_session=False)
    
    # 2. Öğrenci bakiyelerini yükle
    ogrenci_bakiye_map = {o["id"]: o["bakiye"] for o in dump_data.get("ogrenciler", [])}
    mevcut_ogrenciler = db.query(models.Ogrenci).filter(models.Ogrenci.akademi_adi == akademi_adi).all()
    for mo in mevcut_ogrenciler:
        if mo.id in ogrenci_bakiye_map:
            mo.bakiye = ogrenci_bakiye_map[mo.id]

    mevcut_derslikler = db.query(models.Derslik).filter(models.Derslik.akademi_adi == akademi_adi).all()
    derslik_map = {d.ad: d.id for d in mevcut_derslikler}
    derslik_ids_set = {d.id for d in mevcut_derslikler}
            
    # 3. Dalları / Kategorileri ve Sınıfları oluştur ve ID mapping yap
    mevcut_kats = {
        (k.ad or "").strip().lower()
        for k in db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == akademi_adi).all()
    }
    for k_data in dump_data.get("sinif_kategorileri", []):
        k_ad = (k_data.get("ad") or "").strip()
        k_tip = normalize_ders_tipi(k_data.get("ders_tipi", "Grup"))
        if k_ad and k_ad.lower() not in mevcut_kats:
            db.add(models.SinifKategori(ad=k_ad, ders_tipi=k_tip, akademi_adi=akademi_adi))
            mevcut_kats.add(k_ad.lower())

    sinif_id_map = {} # old_id -> new_id
    for s_data in dump_data.get("siniflar", []):
        s_derslik_id = s_data.get("derslik_id")
        if s_derslik_id not in derslik_ids_set:
            s_derslik_id = derslik_map.get(s_data.get("derslik_adi")) if s_data.get("derslik_adi") else None
        s_kat = s_data.get("kategori")
        if s_kat and s_kat.strip() and s_kat.strip().lower() not in mevcut_kats:
            db.add(models.SinifKategori(ad=s_kat.strip(), akademi_adi=akademi_adi))
            mevcut_kats.add(s_kat.strip().lower())
        yeni_sinif = models.Sinif(
            akademi_adi=akademi_adi,
            sinif_adi=s_data["sinif_adi"],
            kategori=s_kat.strip() if s_kat and s_kat.strip() else None,
            kapasite=s_data.get("kapasite", 20),
            ogretmen_adi=s_data.get("ogretmen_adi"),
            derslik_id=s_derslik_id
        )
        db.add(yeni_sinif)
        db.flush() # ID'yi alabilmek için
        sinif_id_map[s_data["id"]] = yeni_sinif.id
        
    # 4. Öğrenci-Sınıf bağlarını yükle
    for os_data in dump_data.get("ogrenci_siniflar", []):
        if os_data["sinif_id"] in sinif_id_map:
            yeni_os = models.OgrenciSinif(
                ogrenci_id=os_data["ogrenci_id"],
                sinif_id=sinif_id_map[os_data["sinif_id"]],
                kalan_ders_hakki=os_data.get("kalan_ders_hakki", 0),
                burslu=bool(os_data.get("burslu", False))
            )
            db.add(yeni_os)
            
    # 5. Ödemeleri yükle
    for od_data in dump_data.get("odemeler", []):
        yeni_od = models.Odeme(
            akademi_adi=akademi_adi,
            ogrenci_id=od_data["ogrenci_id"],
            tutar=od_data["tutar"],
            tarih=safe_parse_date(od_data.get("tarih")),
            durum=od_data["durum"],
            odeme_yontemi=od_data.get("odeme_yontemi"),
            aciklama=od_data.get("aciklama"),
            sinif_adi=od_data.get("sinif_adi"),
            odeme_turu=od_data.get("odeme_turu", "Kurs Ücreti"),
            odeme_periyodu=od_data.get("odeme_periyodu", "Aylık"),
            taksit_sayisi=od_data.get("taksit_sayisi", 1),
            taksit_no=od_data.get("taksit_no", 1)
        )
        db.add(yeni_od)
        
    # 6. Yoklamaları yükle
    for y_data in dump_data.get("yoklamalar", []):
        if y_data["sinif_id"] in sinif_id_map:
            yeni_y = models.Yoklama(
                akademi_adi=akademi_adi,
                ogrenci_id=y_data["ogrenci_id"],
                sinif_id=sinif_id_map[y_data["sinif_id"]],
                tarih=safe_parse_date(y_data.get("tarih")),
                durum=y_data["durum"],
                aciklama=y_data.get("aciklama")
            )
            db.add(yeni_y)
            
    # 7. Ders programlarını yükle
    for dp_data in dump_data.get("ders_programlari", []):
        if dp_data["sinif_id"] in sinif_id_map:
            # Derslik ID'sini isminden veya direkt id'den bul (gelecekteki devirler için derslik_id'yi de destekler)
            d_id = dp_data.get("derslik_id")
            if d_id not in derslik_ids_set:
                d_id = derslik_map.get(dp_data.get("derslik_adi")) if dp_data.get("derslik_adi") else None

            yeni_dp = models.DersProgrami(
                sinif_id=sinif_id_map[dp_data["sinif_id"]],
                gun=dp_data.get("gun", ""),
                baslangic_saati=safe_parse_time(dp_data.get("baslangic_saati")),
                bitis_saati=safe_parse_time(dp_data.get("bitis_saati")),
                ders_adi=dp_data.get("ders_adi", ""),
                ogretmen_adi=dp_data.get("ogretmen_adi"),
                renk=dp_data.get("renk", "indigo"),
                derslik_id=d_id
            )
            db.add(yeni_dp)
            
    # 8. Arşivi sil
    db.delete(arsiv)
    db.commit()
    
    return {"message": "Arşiv başarıyla geri yüklendi. Sistem arşivdeki haline döndü."}



@app.put("/system/maintenance/global")
def update_system_maintenance_global(
    request: schemas.AkademiUpdate,
    db: Session = Depends(get_db),
    _pin: str = Depends(verify_setup_pin)
):
    akademiler = db.query(models.Akademi).all()
    for ak in akademiler:
        ak.is_maintenance_mode = request.is_maintenance_mode
        ak.maintenance_message = request.maintenance_message
        ak.maintenance_end_time = request.maintenance_end_time
    db.commit()
    return {"message": "Sistem genel bakim modu guncellendi."}

