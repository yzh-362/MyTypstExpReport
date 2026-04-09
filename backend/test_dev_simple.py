import asyncio
import httpx
from dev_auth import generate_dev_token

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

token = generate_dev_token()
print(f'Using token: {token}')

async def test():
    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            'http://localhost:8000/api/dev/compile',
            json={'typst_code': test_code},
            headers={'Authorization': f'Dev {token}'}
        )
        print(f'Status: {response.status_code}')
        if response.status_code == 200:
            with open('test_dev.pdf', 'wb') as f:
                f.write(response.content)
            print(f'PDF saved: {len(response.content)} bytes')
        else:
            print(f'Error: {response.text}')

if __name__ == "__main__":
    asyncio.run(test())
