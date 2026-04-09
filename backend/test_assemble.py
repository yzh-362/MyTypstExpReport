import asyncio
import httpx

async def test_assemble_compile():
    # Test body content only (without imports)
    body_content = '''
= 实验目的

测试实验目的。

= 实验原理

测试实验原理。
'''

    metadata = {
        "college": "化学化工学院",
        "major": "化学",
        "student_id": "20260000",
        "name": "测试学生",
        "course": "测试课程",
        "location": "实验室",
        "project": "测试报告"
    }

    compile_request = {
        "body_content": body_content,
        "metadata": metadata
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        # Test dev/compile with new format
        try:
            # First get TOTP token
            totp_response = await client.get("http://localhost:8000/api/dev/totp-status")
            totp_data = totp_response.json()
            print(f"TOTP Status: {totp_data}")

            if not totp_data.get("enabled") or not totp_data.get("configured"):
                print("Dev mode not enabled")
                return

            totp_token = totp_data.get("current_token")
            print(f"Using TOTP token: {totp_token}")

            # Compile with new format
            response = await client.post(
                "http://localhost:8000/api/dev/compile",
                json=compile_request,
                headers={"Authorization": f"Dev {totp_token}"}
            )
            print(f"\nCompile Status: {response.status_code}")

            if response.status_code == 200:
                with open('test_assemble.pdf', 'wb') as f:
                    f.write(response.content)
                print(f"PDF saved: {len(response.content)} bytes")
            else:
                print(f"Error: {response.status_code} - {response.text}")
        except Exception as e:
            print(f"Error: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_assemble_compile())
