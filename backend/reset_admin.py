#!/usr/bin/env python3
"""
Reset admin/teacher accounts with new bcrypt password hashing.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, init_db
from models import User
from auth_utils import hash_password


def reset_admin_accounts():
    """Delete existing admin/teacher accounts and create new ones with bcrypt passwords"""
    db = SessionLocal()
    try:
        # Delete existing admin and teacher accounts
        admin_email = "admin@example.com"
        teacher_email = "teacher@example.com"

        existing_admin = db.query(User).filter(User.email == admin_email).first()
        if existing_admin:
            db.delete(existing_admin)
            print(f"Deleted existing admin: {admin_email}")

        existing_teacher = db.query(User).filter(User.email == teacher_email).first()
        if existing_teacher:
            db.delete(existing_teacher)
            print(f"Deleted existing teacher: {teacher_email}")

        db.commit()

        # Create new admin user with bcrypt password
        admin = User(
            email=admin_email,
            display_name="管理员",
            student_id="ADMIN001",
            hashed_password=hash_password("admin123"),
            role="admin"
        )
        db.add(admin)
        db.commit()
        print("=" * 50)
        print("Admin account created successfully!")
        print("=" * 50)
        print(f"Email:    {admin_email}")
        print(f"Password: admin123")
        print(f"Role:     admin")
        print("=" * 50)

        # Create new teacher account with bcrypt password
        teacher = User(
            email=teacher_email,
            display_name="教师",
            student_id="TEACHER001",
            hashed_password=hash_password("teacher123"),
            role="teacher"
        )
        db.add(teacher)
        db.commit()
        print("\nTeacher account created successfully!")
        print("=" * 50)
        print(f"Email:    {teacher_email}")
        print(f"Password: teacher123")
        print(f"Role:     teacher")
        print("=" * 50)

    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
        import traceback
        traceback.print_exc()
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    reset_admin_accounts()
