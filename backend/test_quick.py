import asyncio
import sys
sys.path.insert(0, str(__file__).rsplit('\\', 1)[0])

from services.compile_service import compile_service

async def test():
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
    try:
        result = await compile_service.compile(test_code)
        print(f'编译成功! PDF大小: {len(result)} bytes')

        # Save to verify
        with open('test_output.pdf', 'wb') as f:
            f.write(result)
        print('PDF已保存到 test_output.pdf')
    except Exception as e:
        print(f'编译失败: {e}')
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test())
