import bcrypt
from sqlalchemy import text
from database import engine, SessionLocal
import models
from logger import get_logger

logger = get_logger("init_db")

def hash_password(password: str) -> str:
    if not password:
        password = ""
    pwd_bytes = password.encode('utf-8')[:72]
    return bcrypt.hashpw(pwd_bytes, bcrypt.gensalt()).decode('utf-8')

def init_db():
    logger.info("Veritabani tablolari olusturuluyor...")
    models.Base.metadata.create_all(bind=engine)

def auto_migrate():
    logger.info("Otomatik migrasyon baslatiliyor...")
    try:
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS tc VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_isim VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_tc VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_isim VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_tc VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS durum VARCHAR DEFAULT 'Aktif';"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kayit_tarihi TIMESTAMP;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS notlar VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_isim VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_yakinlik VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_tc VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_telefon VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_eposta VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS diger_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS dogum_tarihi VARCHAR;"))
            conn.execute(text("ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS birincil_veli VARCHAR DEFAULT 'Kendisi';"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS ogrenci_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS veli_meslek VARCHAR;"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS dogum_tarihi VARCHAR;"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            conn.execute(text("ALTER TABLE on_kayitlar ADD COLUMN IF NOT EXISTS notlar VARCHAR;"))
            
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS kategori VARCHAR;"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS ogretmen_adi VARCHAR;"))
            conn.execute(text("ALTER TABLE siniflar ADD COLUMN IF NOT EXISTS derslik_id INTEGER;"))
            try:
                if engine.dialect.name == "sqlite":
                    cols_info = [row[1] for row in conn.execute(text("PRAGMA table_info(sinif_kategorileri)")).fetchall()]
                    if "ders_tipi" not in cols_info:
                        conn.execute(text("ALTER TABLE sinif_kategorileri ADD COLUMN ders_tipi VARCHAR DEFAULT 'Grup';"))
                else:
                    conn.execute(text("ALTER TABLE sinif_kategorileri ADD COLUMN IF NOT EXISTS ders_tipi VARCHAR DEFAULT 'Grup';"))
                conn.execute(text("UPDATE sinif_kategorileri SET ders_tipi = 'Grup' WHERE ders_tipi IS NULL OR TRIM(ders_tipi) = '';"))
            except Exception as mig_err:
                logger.warning(f"sinif_kategorileri ders_tipi migrasyon uyarisi: {mig_err}")
            
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS odeme_periyodu VARCHAR;"))
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS taksit_sayisi INTEGER;"))
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS taksit_no INTEGER DEFAULT 1;"))
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS aciklama VARCHAR;"))
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS sinif_adi VARCHAR;"))
            conn.execute(text("ALTER TABLE odemeler ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            conn.execute(text("UPDATE odemeler SET akademi_adi = ogrenciler.akademi_adi FROM ogrenciler WHERE odemeler.ogrenci_id = ogrenciler.id AND odemeler.akademi_adi IS DISTINCT FROM ogrenciler.akademi_adi;"))
            conn.execute(text("""
                INSERT INTO odemeler (ogrenci_id, tutar, tarih, odeme_yontemi, odeme_turu, durum, odeme_periyodu, taksit_sayisi, taksit_no, aciklama, akademi_adi)
                SELECT o.id, o.bakiye, COALESCE(o.kayit_tarihi, NOW()), 'Nakit', 'Kurs Ücreti', 'Ödendi', 'Aylık', 1, 1, 'Kurs Ücreti Tahsilatı', COALESCE(o.akademi_adi, 'Test1')
                FROM ogrenciler o
                WHERE o.bakiye > 0
                  AND NOT EXISTS (SELECT 1 FROM odemeler od WHERE od.ogrenci_id = o.id);
            """))
            
            conn.execute(text("ALTER TABLE yoklamalar ADD COLUMN IF NOT EXISTS aciklama VARCHAR;"))
            conn.execute(text("ALTER TABLE yoklamalar ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            
            conn.execute(text("ALTER TABLE kullanicilar ADD COLUMN IF NOT EXISTS akademi_adi VARCHAR DEFAULT 'Test1';"))
            
            cols = ["anne_telefon", "anne_isim", "anne_tc", "anne_eposta", "anne_meslek",
                    "baba_telefon", "baba_isim", "baba_tc", "baba_eposta", "baba_meslek",
                    "tc", "telefon", "eposta", "adres"]
            for col in cols:
                try:
                    conn.execute(text(f"ALTER TABLE ogrenciler ALTER COLUMN {col} DROP NOT NULL;"))
                except Exception:
                    pass
            try:
                conn.execute(text("DROP INDEX IF EXISTS ix_ogrenciler_telefon;"))
            except Exception:
                pass
            conn.commit()
        logger.info("Otomatik migrasyon tamamlandi.")
    except Exception as e:
        logger.error(f"Otomatik migrasyon uyarisi: {e}")

def seed_initial_user():
    logger.info("Baslangic verileri kontrol ediliyor...")
    try:
        db = SessionLocal()
        if db.query(models.Akademi).count() == 0:
            test1 = models.Akademi(name="Test1")
            db.add(test1)
            db.commit()

        all_akademiler = db.query(models.Akademi).all()
        for ak in all_akademiler:
            existing_kat_count = db.query(models.SinifKategori).filter(models.SinifKategori.akademi_adi == ak.name).count()
            if existing_kat_count == 0:
                for default_kat in ("Dans", "Müzik", "Bale"):
                    db.add(models.SinifKategori(ad=default_kat, akademi_adi=ak.name))
        db.commit()

        first_ak = db.query(models.Akademi).first()
        default_ak_name = first_ak.name if first_ak else "Test1"

        admin_user = db.query(models.Kullanici).filter(models.Kullanici.kullanici_adi == "doruk").first()
        if not admin_user:
            admin_user = models.Kullanici(
                kullanici_adi="doruk",
                sifre=hash_password("Dd150106!"),
                rol="Yönetici",
                ad_soyad="Doruk (Yönetici)",
                akademi_adi=default_ak_name
            )
            db.add(admin_user)
            db.commit()
            logger.info(f"Ilk yonetici kullanicisi (doruk / Dd150106! - {default_ak_name}) olusturuldu.")
        else:
            if not admin_user.akademi_adi:
                admin_user.akademi_adi = default_ak_name
            if not (admin_user.sifre.startswith("$2b$") or admin_user.sifre.startswith("$2a$")):
                admin_user.sifre = hash_password("Dd150106!")
            db.commit()
        db.close()
        logger.info("Baslangic verileri basariyla yuklendi.")
    except Exception as e:
        logger.error(f"Kullanici seed uyarisi: {e}")

if __name__ == "__main__":
    init_db()
    auto_migrate()
    seed_initial_user()
    logger.info("Tum veritabani kurulum islemleri tamamlandi!")
