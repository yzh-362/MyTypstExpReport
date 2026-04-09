from database import SessionLocal
from models import Report

db = SessionLocal()
try:
    reports = db.query(Report).all()
    print(f'Total reports: {len(reports)}')
    for r in reports:
        is_sub = getattr(r, 'is_submitted', 'MISSING')
        print(f'Report {r.id}: is_submitted={is_sub}')
finally:
    db.close()
