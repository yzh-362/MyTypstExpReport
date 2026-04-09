"""Debug test to check generated code."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from services.compile_service import compile_service

async def test():
    body = '''= 实验数据与处理

#simple-line-plot(
  (1, 2, 3, 4, 5),
  (2.1, 3.9, 6.2, 8.1, 9.8),
  title: "线性拟合示例",
  x-label: "时间 (s)",
  y-label: "速度 (m/s)",
  regression-data: linear-regression((1, 2, 3, 4, 5), (2.1, 3.9, 6.2, 8.1, 9.8))
)'''
    
    metadata = {
        'college': '化学化工学院',
        'major': '化学',
        'student_id': '20260001',
        'name': '测试学生',
        'course': '物理化学实验',
        'location': '化学楼实验室',
        'project': '示例实验报告'
    }
    
    full_code = compile_service.assemble_full_code(body, metadata)
    print("=== FULL CODE ===")
    print(full_code)
    print("=================")
    
    print("\nCompiling...")
    try:
        pdf = await compile_service.compile(full_code)
        print(f"SUCCESS! PDF size: {len(pdf)} bytes")
        Path('test_debug.pdf').write_bytes(pdf)
    except Exception as e:
        print(f"FAILED: {e}")

if __name__ == "__main__":
    asyncio.run(test())
