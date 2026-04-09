import asyncio
import httpx

async def test_dev_compile():
    test_code = '''#import "report-template.typ": *

#let my-info = (
  college: "化学化工学院",
  major: "化学",
  student-id: "20260000",
  name: "测试"
)

#show: experiment-report.with(
  college: my-info.college,
  major: my-info.major,
  course: "测试课程",
  location: "实验室",
  student-id: my-info.student-id,
  name: my-info.name,
  project: "测试报告"
)

= 实验目的

测试实验目的。
'''

    # First get current TOTP token
    from dev_auth import generate_dev_token
    token = generate_dev_token()
    print(f"Using TOTP token: {token}")

    async with httpx.AsyncClient() as client:
        # Test dev/totp-status
        try:
            response = await client.get("http://localhost:8000/api/dev/totp-status")
            print(f"TOTP Status: {response.status_code}")
            print(f"Response: {response.text}")
        except Exception as e:
            print(f"TOTP Status Error: {e}")

        # Test dev/compile
        try:
            response = await client.post(
                "http://localhost:8000/api/dev/compile",
                json={"typst_code": test_code},
                headers={"Authorization": f"Dev {token}"},
                timeout=60.0
            )
            print(f"\nCompile Status: {response.status_code}")
            print(f"Content-Type: {response.headers.get('content-type')}")

            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                if 'application/pdf' in content_type:
                    print(f"PDF size: {len(response.content)} bytes")
                    with open('test_dev_compile.pdf', 'wb') as f:
                        f.write(response.content)
                    print("PDF saved to test_dev_compile.pdf")
                else:
                    print(f"Unexpected response: {response.text}")
            else:
                print(f"Error: {response.status_code} - {response.text}")
        except Exception as e:
            print(f"Compile Error: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_dev_compile())
