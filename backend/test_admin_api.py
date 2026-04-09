#!/usr/bin/env python3
"""Test admin API using httpx"""
import httpx

BASE_URL = "http://localhost:8000"

# Login as admin
login_data = {
    "email": "admin@example.com",
    "password": "admin123"
}

try:
    print("Testing admin login...")
    response = httpx.post(f"{BASE_URL}/api/auth/login/credentials", json=login_data)
    print(f"Login status: {response.status_code}")
    
    if response.status_code == 200:
        token = response.json()["access_token"]
        print(f"Got token: {token[:20]}...")
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Test getting all reports
        print("\nTesting get all reports...")
        response = httpx.get(
            f"{BASE_URL}/api/admin/reports?skip=0&limit=10",
            headers=headers
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
    else:
        print(f"Login failed: {response.text}")
        
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
