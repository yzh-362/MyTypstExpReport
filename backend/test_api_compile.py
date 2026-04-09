import asyncio
import httpx

async def test_compile_api():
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

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                "http://localhost:8000/api/compile",
                json={"typst_code": test_code},
                timeout=60.0
            )
            print(f"Status: {response.status_code}")
            if response.status_code == 200:
                print(f"PDF size: {len(response.content)} bytes")
                with open('test_api_result.pdf', 'wb') as f:
                    f.write(response.content)
                print("PDF saved to test_api_result.pdf")
            else:
                print(f"Error: {response.text}")
        except Exception as e:
            print(f"Request failed: {e}")

if __name__ == "__main__":
    asyncio.run(test_compile_api())
