#!/usr/bin/env python3
"""
Initialize admin/teacher account in the database.
Run this script to create a default teacher account.
"""
import os
import sys

# Add backend to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, init_db
from models import User
from auth_utils import hash_password


def create_admin_account():
    """Create default admin/teacher account"""
    db = SessionLocal()
    try:
        # Check if admin already exists
        admin_email = "admin@example.com"
        existing_admin = db.query(User).filter(User.email == admin_email).first()
        
        if existing_admin:
            print(f"Admin account already exists: {admin_email}")
            print(f"Role: {existing_admin.role}")
            return
        
        # Create admin user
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
        
        # Also create a teacher account
        teacher_email = "teacher@example.com"
        existing_teacher = db.query(User).filter(User.email == teacher_email).first()
        
        if not existing_teacher:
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
        else:
            print(f"\nTeacher account already exists: {teacher_email}")
            
    except Exception as e:
        print(f"Error creating admin account: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    create_admin_account()
