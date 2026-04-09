import asyncio
import httpx

async def test():
    async with httpx.AsyncClient(timeout=120.0) as client:
        # Get TOTP token
        totp_resp = await client.get("http://localhost:8000/api/dev/totp-status")
        totp_data = totp_resp.json()
        token = totp_data["current_token"]
        print(f"Using token: {token}")

        # Test compile
        response = await client.post(
            "http://localhost:8000/api/dev/compile",
            json={
                "body_content": "= 测试\n\n测试内容。",
                "metadata": {
                    "college": "化学化工学院",
                    "major": "化学",
                    "student_id": "20260000",
                    "name": "测试",
                    "course": "测试课程",
                    "location": "实验室",
                    "project": "测试报告"
                }
            },
            headers={"Authorization": f"Dev {token}"}
        )
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            with open("test_direct.pdf", "wb") as f:
                f.write(response.content)
            print(f"PDF saved: {len(response.content)} bytes")
        else:
            print(f"Error: {response.text}")

if __name__ == "__main__":
    asyncio.run(test())
