from database import SessionLocal
from models import User, Course, Experiment
from auth_utils import hash_password
from datetime import datetime

def init_database():
    db = SessionLocal()
    try:
        # Create admin user
        admin = db.query(User).filter(User.email == "admin@example.com").first()
        if not admin:
            admin = User(
                id="admin-001",
                email="admin@example.com",
                display_name="管理员",
                student_id="ADMIN001",
                hashed_password=hash_password("admin123"),
                role="admin",
                created_at=datetime.utcnow()
            )
            db.add(admin)
            print("Created admin user: admin@example.com / admin123")

        # Create teacher user
        teacher = db.query(User).filter(User.email == "teacher@example.com").first()
        if not teacher:
            teacher = User(
                id="teacher-001",
                email="teacher@example.com",
                display_name="教师",
                student_id="TEACHER001",
                hashed_password=hash_password("teacher123"),
                role="teacher",
                created_at=datetime.utcnow()
            )
            db.add(teacher)
            print("Created teacher user: teacher@example.com / teacher123")

        # Create sample course
        course = db.query(Course).filter(Course.code == "CS101").first()
        if not course:
            course = Course(
                id="course-001",
                code="CS101",
                name="计算机科学导论",
                description="计算机科学基础课程",
                created_at=datetime.utcnow()
            )
            db.add(course)
            db.flush()
            print("Created course: CS101 - 计算机科学导论")

            # Create sample experiment
            experiment = Experiment(
                id="exp-001",
                course_id=course.id,
                name="实验一：Python基础编程",
                description="学习Python基础语法和编程技巧",
                location="计算机实验室A",
                created_at=datetime.utcnow()
            )
            db.add(experiment)
            print("Created experiment: 实验一：Python基础编程")

        db.commit()
        print("Database initialization completed!")
    except Exception as e:
        db.rollback()
        print(f"Error initializing database: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    init_database()
