"""Test compilation with body_content and metadata."""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from services.compile_service import compile_service

async def test_compile():
    """Test compile with body_content and metadata."""
    body_content = '''
= 实验目的

本实验旨在测试编译功能。

= 实验原理

这是一个测试内容。
'''

    metadata = {
        "college": "化学化工学院",
        "major": "化学",
        "student_id": "20260001",
        "name": "测试学生",
        "course": "物理化学实验",
        "location": "化学楼实验室",
        "project": "测试实验报告"
    }

    print("Assembling full code...")
    full_code = compile_service.assemble_full_code(body_content, metadata)
    print("\n=== Generated Full Code (first 500 chars) ===")
    print(full_code[:500])
    print("\n...")
    print("\n=== Full Code (last 500 chars) ===")
    print(full_code[-500:])

    print("\n\nCompiling...")
    try:
        pdf_bytes = await compile_service.compile(full_code)
        print(f"SUCCESS! PDF size: {len(pdf_bytes)} bytes")

        # Save PDF for inspection
        output_path = Path(__file__).parent / "test_output.pdf"
        output_path.write_bytes(pdf_bytes)
        print(f"PDF saved to: {output_path}")
        return True
    except Exception as e:
        print(f"FAILED: {e}")
        return False

if __name__ == "__main__":
    result = asyncio.run(test_compile())
    sys.exit(0 if result else 1)
