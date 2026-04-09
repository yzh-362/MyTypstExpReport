#!/usr/bin/env python3
"""
Delete existing student users so they can re-login with bcrypt passwords.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, init_db
from models import User


def reset_student_users():
    """Delete all student users (role='user') so they can re-login with bcrypt passwords"""
    db = SessionLocal()
    try:
        # Find all student users (role='user')
        student_users = db.query(User).filter(User.role == 'user').all()
        
        count = 0
        for user in student_users:
            db.delete(user)
            count += 1
            print(f"Deleted student user: {user.display_name} ({user.student_id})")
        
        db.commit()
        print(f"\nTotal deleted: {count} student users")
        print("Students will need to re-login to create new accounts with bcrypt passwords.")
        
    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
        import traceback
        traceback.print_exc()
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    reset_student_users()
