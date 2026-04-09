#!/usr/bin/env python3
"""
Reset all data - delete all reports and student users.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, init_db, engine
from models import Report, User


def reset_all_data():
    """Delete all reports and student users"""
    db = SessionLocal()
    try:
        # Delete all reports first (to avoid foreign key constraint)
        report_count = db.query(Report).count()
        db.query(Report).delete()
        db.commit()
        print(f"Deleted {report_count} reports")
        
        # Delete all student users (role='user')
        student_users = db.query(User).filter(User.role == 'user').all()
        count = 0
        for user in student_users:
            db.delete(user)
            count += 1
            print(f"Deleted student user: {user.display_name} ({user.student_id})")
        
        db.commit()
        print(f"\nTotal deleted: {count} student users")
        print("All data has been reset. Students will need to re-login.")
        
    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
        import traceback
        traceback.print_exc()
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    reset_all_data()
