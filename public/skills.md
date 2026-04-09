### 实验报告模板快速参考 (Skills)

#### 1. 作为库引入与正文编写格式 (防污染规范)
请在新建的正文 `.typ` 文档（如 `main.typ`）中引入本模板，绝不要直接在模板库文件中编写正文。正文文档的标准格式如下：

```typst
#import "report-template.typ": *

#show: experiment-report.with(
  college: "学院名称",
  major: "专业名称",
  course: "课程名称",
  location: "实验地点",
  // year: 2024, month: 10, day: 1, // 可选：指定特定日期，默认取系统当天日期
  // logo: "custom-logo.png",       // 可选：自定义左上角 Logo 图片路径
  student-id: "学号",
  name: "姓名",
  project: "实验项目名称"
)

= 实验目的
// 在此处编写实验目的...

= 实验原理
// 在此处编写实验原理...

= 实验结果与讨论
// 在此处编写实验结果与讨论，并使用下方列出的绘图函数...

= 结论
// 在此处编写实验结论...
```

#### 2. Typst 基础排版语法规范 (严禁使用 Markdown 语法)
- **标题**: 使用 `=` 表示一级标题，`==` 表示二级标题。**严禁**使用 Markdown 的 `#`，因为在 Typst 中 `#` 用于调用函数或变量。
- **有序列表**: 使用 `+` 号。例如：
  ```typst
  + 第一项
  + 第二项
  ```
  **严禁**使用 `1.` 这种 Markdown 格式，Typst 推荐使用 `+` 自动编号。
- **无序列表**: 使用 `-` 号。例如：
  ```typst
  - 列表项 A
  - 列表项 B
  ```
- **粗体与斜体**: 粗体使用 `*粗体*`，斜体使用 `_斜体_`。

#### 3. 数据分析与综合绘图
- **线性回归**: `#let reg = linear-regression(x, y)` 返回 `(k: 斜率, b: 截距, r2: 决定系数)`
- **综合与连续曲线绘图**:
  ```typst
  // 1. 绘制离散数据点并可叠加多种图层：
  #simple-line-plot(
    x-list, y-list, width: 10cm, height: 6.5cm,
    smooth: true,           // 开启 Catmull-Rom 平滑插值
    show-raw-line: true,    // 叠加原始折线 (灰色虚线)
    regression-data: reg,   // 叠加线性拟合线 (需先调用 linear-regression)
    curve-func: x => ...,   // 叠加自定义数学理论曲线
    bar-data: bar-list,     // 叠加底层直方图
    title: "图表标题",
    x-label: [浓度 ($"mol"\/"L"$)], // 注意转义单位的斜杠
    y-label: [吸光度 ($"A"$)]
  )
  
  // 2. 仅绘制纯数学理论连续曲线 (原 simple-curve-plot 功能)：
  #simple-line-plot(curve-func: x => calc.sin(x), curve-domain: (0, 10))
  ```

#### 4. 辅助组件与布局
- **侧边栏文本框**: `#question-box(title: "思考题")[内容]`
- **矩阵热图**: `#simple-heatmap(matrix)`
- **独立直方图**: `#simple-bar-chart(data)`
- **局部双栏排版**: `#columns(2)[ 左栏 #colbreak() 右栏 ]`

#### 5. 严谨公式与单位书写规范 (核心铁律)
- **必须转义斜杠**：在 Typst 的数学公式中书写单位符号时，必须使用 `\/` 对斜杠进行转义，以防止触发 Typst 的分数排版。示例：`$"mol"\/"L"$`、`$"g"\/"cm"^3$`。
- **双引号包裹纯文本/元素**：公式中的所有普通文本、物理单位符号、化学元素，**必须**使用双引号 `""` 包裹（例如 `$"mol"$`、`$"H"_2"O"$`、`$"A"$`），以防止被误解析为 Typst 的数学变量导致斜体或排版错误。
- **数学环境包裹**：所有的公式和单位都必须使用 `$...$` 包裹（行内公式）或 `$ ... $` 带空格/换行包裹（块级公式）。**严禁**使用 LaTeX 的 `$$...$$`、`\begin{equation}` 等语法。
- **Typst 数学语法**：Typst 的数学语法与 LaTeX 不同。
  - 分数：使用 `a / b`，不要使用 `\frac{a}{b}`。
  - 下标：使用 `a_b`。
  - 上标：使用 `a^b`。
  - 希腊字母：直接拼写，如 `alpha`, `beta`，不要加反斜杠 `\alpha`。
  - 乘号：使用 `times`，不要使用 `\times`。
  - 积分：使用 `integral`，不要使用 `\int`。
  - 根号：使用 `sqrt(x)`，不要使用 `\sqrt{x}`。
- **内容块 (Content Block)**：在代码模式下（例如调用函数传参时），若要传入包含纯文本、公式或排版指令的复合内容，必须使用方括号 `[...]` 将其包裹，以此从代码模式切换回排版模式（例如 `x-label: [浓度 ($"mol"\/"L"$)]`）。

#### 6. AI 助手交互规范
AI 助手可以通过返回特定的 JSON 格式来自动更新用户的文档。支持的 `cell.type` 包括：
- `typst`: 包含 Typst 代码的单元格。
- `code`: 包含 Python 代码的单元格。
- `table`: 包含表格数据的单元格（通过可视化编辑器编辑）。
- `plot`: 包含图表配置的单元格（通过可视化编辑器编辑）。

如果需要更新文档，请返回如下 JSON 格式（可以包含在 markdown 代码块中）：
```json
{
  "action": "update_cells",
  "cells": [
    { "type": "typst", "sectionName": "= 实验目的", "content": "+ 了解...\\n+ 掌握..." }
  ]
}
```
