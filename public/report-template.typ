#import "packages/preview/cetz/0.3.2/src/lib.typ" as cetz
#import "packages/preview/cetz-plot/0.1.1/src/plot.typ" as plot
#let experiment-report(
  college: "",
  major: "",
  course: "",
  location: "",
  year: none,
  month: none,
  day: none,
  student-id: "",
  name: "",
  project: "",
  logo: "https://www.sxu.edu.cn/images/logo.png",
  body
) = {
  // 自动获取当前时间
  let current-datetime = datetime.today()
  let display-year = if year == none { str(current-datetime.year()) } else { str(year) }
  let display-month = if month == none { str(current-datetime.month()) } else { str(month) }
  let display-day = if day == none { str(current-datetime.day()) } else { str(day) }

  // 页面基础设置 (核心排版逻辑)
  set page(
    paper: "a4",
    // 精确锁定正文起始位置：2cm(顶端空隙) + 4.5cm(表头固定高度) = 6.5cm
    margin: (top: 5.5cm, bottom: 1cm, left: 1cm, right: 1cm),
    // 强制表头从距离页面顶部 0.4cm 处开始渲染
    header-ascent: 0.4cm,
    header: [
      #set text(font: ("Times New Roman", "SimSun"), size: 12pt, lang: "zh")
      // 锁定表头容器高度为 4.5cm，实现数学级别的绝对对齐
      #block(width: 100%, height: 4.5cm, {
        // 顶部三列布局：Logo、标题、右侧信息
        grid(
          // 左列设为 3.5cm，中列自适应填充，右列 7.5cm
          columns: (3.5cm, 1fr, 7.5cm),
          align: (center + horizon, center + horizon, left + horizon),

          // 1. Logo区域
          {
            let logo-size = 2.5cm
            if type(logo) == str {
              image(logo, width: logo-size)
            } else if logo != none {
              box(width: logo-size, logo)
            } else {
              circle(radius: 2cm, stroke: 1pt)[Logo]
            }
          },

          // 2. 主标题
          text(size: 29pt, weight: 800, font: ( "STZhongsong"), stroke: 0.2pt, tracking: 0.5em)[实验报告],

          // 3. 右上角信息栏
          {
            set text(size: 10pt)
            let field(label, content) = {
              grid(
                columns: (4.5em, 1fr),
                align: (left + bottom, left + bottom),
                label,
                box(width: 100%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), align(center, content))
              )
            }

            set block(spacing: 0.6em)
            field([学#h(2em)院], college)
            field([专#h(2em)业], major)
            field([实验课程], course)
            field([实验地点], location)

            // 日期特殊排版
            grid(
              columns: (4.5em, 1fr, auto, 1fr, auto, 1fr, auto),
              align: (left+bottom, center+bottom, center+bottom, center+bottom, center+bottom, center+bottom, center+bottom),
              [实验日期],
              box(width: 100%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), display-year), [年],
              box(width: 100%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), display-month), [月],
              box(width: 100%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), display-day), [日]
            )
          }
        )
        // 贯穿全宽的水平分割线
        line(length: 100%, stroke: 1.2pt)
        // 底部学生信息栏
        {
          set text(size: 11pt)
          grid(
            columns: (auto, 1fr, auto, 1fr, auto, 2.5fr),
            align: (left+bottom, center+bottom, left+bottom, center+bottom, left+bottom, center+bottom),
            [学号#h(0.5em)], box(width: 95%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), student-id),
            [姓名#h(0.5em)], box(width: 95%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), name),
            [实验项目#h(0.5em)], box(width: 100%, stroke: (bottom: 0.5pt), inset: (bottom: 2pt), project)
          )
        }
      })
    ]
  )

  // 默认字体设置 (支持中英文混排)，并设置语言为中文以本地化图表名称
  set text(font: ("Times New Roman", "SimSun"), size: 12pt, lang: "zh")

  // 开启标题自动编号
  set heading(numbering: "1.")

  // 优化代码块显示效果：添加背景色、圆角、边框以及右上角语言提示
  show raw.where(block: true): it => block(
    fill: rgb("#f8f9fa"),
    inset: 12pt,
    radius: 6pt,
    stroke: 1pt + rgb("#dee2e6"),
    width: 100%,
    {
      if it.lang != none {
        place(
          top + right,
          dx: 4pt,
          dy: -6pt,
          text(font: "Consolas", size: 10pt, fill: rgb("#6c757d"), weight: "bold", it.lang)
        )
      }
      text(font: ("Consolas", "SimSun"), size: 10.5pt, it)
    }
  )

  // 优化标题段前段后间距
  show heading: it => {
    v(0.1em)
    it
    v(0.1em)
  }

  // 正文排版设置：两端对齐，首行缩进两字符
  set par(justify: true, first-line-indent: 2em)
  body
}

// === 排版与绘图辅助函数定义区 ===

// 1. 独立文本框函数 (用于问题、思考、注意事项等)
#let question-box(title: "问题与思考", body) = {
  block(
    width: 100%,
    fill: rgb("#f4f8fa"),
    stroke: (left: 4pt + rgb("#0074d9")),
    inset: (x: 1.2em, y: 1em),
    radius: (right: 4pt),
    [
      #text(weight: "bold", fill: rgb("#0074d9"), size: 11pt)[#title]
      #v(0.6em, weak: true)
      #set text(size: 10.5pt, fill: rgb("#333333"))
      #body
    ]
  )
}

// 2. 简单线性回归计算函数
#let linear-regression(x-list, y-list) = {
  let n = x-list.len()
  let sum-x = x-list.sum()
  let sum-y = y-list.sum()
  let mean-x = sum-x / n
  let mean-y = sum-y / n

  let num = 0.0
  let den = 0.0
  let ss-tot = 0.0

  for i in range(n) {
    let dx = x-list.at(i) - mean-x
    let dy = y-list.at(i) - mean-y
    num = num + dx * dy
    den = den + dx * dx
    ss-tot = ss-tot + dy * dy
  }

  let k = if den != 0 { num / den } else { 0 }
  let b = mean-y - k * mean-x

  let ss-res = 0.0
  for i in range(n) {
    let y-pred = k * x-list.at(i) + b
    let dy-res = y-list.at(i) - y-pred
    ss-res = ss-res + dy-res * dy-res
  }

  let r-squared = if ss-tot != 0 { 1.0 - (ss-res / ss-tot) } else { 0 }

  return (k: k, b: b, r2: r-squared)
}

// 2.5 自动插值算法：Catmull-Rom 样条平滑插值函数 (将离散数组转化为连续平滑函数)
#let spline-interpolate(x-list, y-list, x) = {
  let n = x-list.len()
  if x <= x-list.at(0) { return y-list.at(0) }
  if x >= x-list.at(n - 1) { return y-list.at(n - 1) }

  let i = 0
  while i < n - 1 and x > x-list.at(i + 1) {
    i += 1
  }

  let x0 = if i > 0 { x-list.at(i - 1) } else { x-list.at(0) - (x-list.at(1) - x-list.at(0)) }
  let y0 = if i > 0 { y-list.at(i - 1) } else { y-list.at(0) - (y-list.at(1) - y-list.at(0)) }

  let x1 = x-list.at(i)
  let y1 = y-list.at(i)

  let x2 = x-list.at(i + 1)
  let y2 = y-list.at(i + 1)

  let x3 = if i < n - 2 { x-list.at(i + 2) } else { x-list.at(n - 1) + (x-list.at(n - 1) - x-list.at(n - 2)) }
  let y3 = if i < n - 2 { y-list.at(i + 2) } else { y-list.at(n - 1) + (y-list.at(n - 1) - y-list.at(n - 2)) }

  let t = if x2 != x1 { (x - x1) / (x2 - x1) } else { 0 }
  let t2 = t * t
  let t3 = t2 * t

  let c0 = y1
  let c1 = 0.5 * (y2 - y0)
  let c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3
  let c3 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3

  return c0 + c1 * t + c2 * t2 + c3 * t3
}

// 3. 折线图与多重综合绘图函数 (已终极进化：整合纯曲线绘制，支持散点、折线、平滑曲线、拟合线、数学曲线以及底层直方图混合渲染)
#let simple-line-plot(
  ..data, // 支持动态接收位置参数 x-list 和 y-list，或完全省略以纯曲线模式渲染
  width: 10cm, height: 6.5cm,
  show-points: true,
  smooth: false,         // 自动插值平滑开关
  show-raw-line: false,  // 是否同时显示原始相连折线
  regression-data: none,
  curve-func: none,      // 传入连续函数，用于叠加或单独展现曲线图
  curve-domain: none,    // 连续函数的定义域区间
  bar-data: none,        // 用于在底部叠加的直方图数据
  title: none,
  x-label: none,
  y-label: none
) = {
  let pos = data.pos()
  let x-list = none
  let y-list = none
  if pos.len() >= 2 {
    x-list = pos.at(0)
    y-list = pos.at(1)
  }

  let w = width / 1cm
  let h = height / 1cm

  align(center, cetz.canvas({
    // 使用完全限定引用，避免函数内部通配符导入导致的命名空间问题
    plot.plot(
      size: (w, h),
      x-label: if x-label != none { text(size: 9pt)[#x-label] } else { none },
      y-label: if y-label != none { text(size: 9pt)[#y-label] } else { none },
      {
        if x-list != none and y-list != none {
          let plot-data = array.zip(x-list, y-list)

          // 核心渲染层级控制：1. 最底层渲染直方图，防止遮挡任何上层线型
          if bar-data != none {
            let b-data = ()
            let limit = calc.min(x-list.len(), bar-data.len())
            for i in range(limit) {
              b-data.push((x-list.at(i), bar-data.at(i)))
            }
            // 采用较浅的颜色渲染底部直方图，以免喧宾夺主
            plot.add-bar(b-data, style: (fill: rgb(176, 196, 222), stroke: 0.5pt + rgb("#203554")))
          }

          // 2. 倒数第二层：原始连接折线
          if smooth {
            let x-min = calc.min(..x-list)
            let x-max = calc.max(..x-list)

            if show-raw-line {
              plot.add(plot-data, style: (stroke: (paint: gray, dash: "dashed", thickness: 1pt)))
            }

            // 3. 中间层：平滑插值曲线
            plot.add(
              domain: (x-min, x-max),
              x => spline-interpolate(x-list, y-list, x),
              style: (stroke: blue + 1.2pt)
            )
            // 4. 上层：数据散点
            if show-points {
              plot.add(plot-data, mark: "o", style: (stroke: none), mark-style: (fill: red, stroke: none))
            }
          } else {
            // 常规折线渲染逻辑
            if show-points {
              plot.add(plot-data, mark: "o", style: (stroke: blue + 1.2pt), mark-style: (fill: red, stroke: none))
            } else {
              plot.add(plot-data, style: (stroke: blue + 1.2pt))
            }
          }

          // 5. 顶层叠加逻辑：线性回归线
          if regression-data != none {
            let x-min = calc.min(..x-list)
            let x-max = calc.max(..x-list)
            let y-pred-start = regression-data.k * x-min + regression-data.b
            let y-pred-end = regression-data.k * x-max + regression-data.b
            plot.add(
              ((x-min, y-pred-start), (x-max, y-pred-end)),
              style: (stroke: (paint: green, dash: "dashed", thickness: 1pt))
            )
          }

          // 6. 顶层叠加逻辑：数学连续函数理论曲线
          if curve-func != none {
            let domain = if curve-domain != none { curve-domain } else { (calc.min(..x-list), calc.max(..x-list)) }
            plot.add(
              domain: domain,
              curve-func,
              style: (stroke: rgb("#ff7f0e") + 1.5pt)
            )
          }
        } else {
          // 纯数学曲线渲染模式（无需传入离散数据）
          if curve-func != none {
            let domain = if curve-domain != none { curve-domain } else { (0, 10) }
            plot.add(
              domain: domain,
              curve-func,
              style: (stroke: blue + 1.2pt)
            )
          }
        }
      }
    )

    if title != none {
      cetz.draw.content((w / 2, h + 0.5), text(weight: "bold", size: 10.5pt)[#title])
    }

    if regression-data != none and x-list != none {
      let sign = if regression-data.b >= 0 { "+" } else { "" }
      let eq-text = [
        $y = #calc.round(regression-data.k, digits: 3) x #sign #calc.round(regression-data.b, digits: 3)$\
        $R^2 = #calc.round(regression-data.r2, digits: 4)$
      ]
      cetz.draw.content((w * 0.25, h - 0.5), block(fill: rgb(255, 255, 255, 200), stroke: 0.5pt + luma(180), inset: 6pt, radius: 2pt, text(size: 8pt)[#eq-text]))
    }
  }))
}

// 4. 直方图/柱状图绘制函数 (所有函数均已对外暴露宽度和高度设置)
#let simple-bar-chart(data-list, width: 8cm, height: 5cm) = {
  let w = width / 1cm
  let h = height / 1cm
  let bar-data = ()

  for i in range(data-list.len()) {
    bar-data.push((i + 1, data-list.at(i)))
  }

  align(center, cetz.canvas({
    // 使用完全限定引用
    plot.plot(
      size: (w, h),
      x-tick-step: 1,
      {
        plot.add-bar(bar-data, style: (fill: rgb("#4c72b0"), stroke: 0.5pt + rgb("#203554")))
      }
    )
  }))
}

// 5. 多维列表热图渲染函数
#let simple-heatmap(matrix, cell-size: 20pt) = {
  let rows = matrix.len()
  let cols = matrix.at(0).len()
  let flat-data = matrix.flatten()
  let min-val = calc.min(..flat-data)
  let max-val = calc.max(..flat-data)
  let range-val = if max-val != min-val { max-val - min-val } else { 1.0 }
  let c-size = cell-size / 1cm

  align(center, cetz.canvas({
    // 使用完全限定引用
    for r in range(rows) {
      for c in range(cols) {
        let val = matrix.at(r).at(c)
        let intensity = (val - min-val) / range-val

        let gb = 255 - int(intensity * 255)
        let cell-color = rgb(255, gb, gb)

        let x = c * c-size
        let y = (rows - r - 1) * c-size

        cetz.draw.rect((x, y), (x + c-size, y + c-size), fill: cell-color, stroke: 0.5pt + luma(200))
        cetz.draw.content((x + c-size / 2, y + c-size / 2), text(size: 8pt, fill: if intensity > 0.6 { white } else { black })[#calc.round(val, digits: 2)])
      }
    }
  }))
}
