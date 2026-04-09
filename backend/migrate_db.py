#!/usr/bin/env python3
"""
Migrate database to add new columns for grading feature.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import create_engine, text
from config import get_settings

settings = get_settings()
SQLALCHEMY_DATABASE_URL = settings.database_url

def migrate():
    """Add missing columns to reports table"""
    engine = create_engine(SQLALCHEMY_DATABASE_URL)
    
    with engine.connect() as conn:
        # Check if columns exist
        result = conn.execute(text("PRAGMA table_info(reports)"))
        columns = [row[1] for row in result]
        
        print("Existing columns:", columns)
        
        # Add missing columns
        if 'score' not in columns:
            print("Adding 'score' column...")
            conn.execute(text("ALTER TABLE reports ADD COLUMN score FLOAT"))
            
        if 'feedback' not in columns:
            print("Adding 'feedback' column...")
            conn.execute(text("ALTER TABLE reports ADD COLUMN feedback TEXT"))
            
        if 'graded_by' not in columns:
            print("Adding 'graded_by' column...")
            conn.execute(text("ALTER TABLE reports ADD COLUMN graded_by TEXT"))
            
        if 'graded_at' not in columns:
            print("Adding 'graded_at' column...")
            conn.execute(text("ALTER TABLE reports ADD COLUMN graded_at TIMESTAMP"))
        
        conn.commit()
        print("Migration completed successfully!")
        
        # Verify
        result = conn.execute(text("PRAGMA table_info(reports)"))
        new_columns = [row[1] for row in result]
        print("Updated columns:", new_columns)

if __name__ == "__main__":
    migrate()
