#!/usr/bin/env python3
"""Test the reports API"""
import requests
import json

BASE_URL = "http://localhost:8000"

# First, login as a student
login_data = {
    "name": "测试学生",
    "student_id": "20260001"
}

try:
    print("Testing login...")
    response = requests.post(f"{BASE_URL}/api/auth/login", json=login_data)
    print(f"Login status: {response.status_code}")
    
    if response.status_code == 200:
        token = response.json()["access_token"]
        print(f"Got token: {token[:20]}...")
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Test creating a report
        print("\nTesting create report...")
        report_data = {
            "title": "测试报告",
            "cells": [
                {"id": "test-1", "type": "typst", "sectionName": "实验目的", "content": "测试内容"}
            ]
        }
        
        response = requests.post(
            f"{BASE_URL}/api/reports",
            json=report_data,
            headers=headers
        )
        print(f"Create report status: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 200:
            print("\nReport created successfully!")
        else:
            print(f"\nError: {response.text}")
    else:
        print(f"Login failed: {response.text}")
        
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
