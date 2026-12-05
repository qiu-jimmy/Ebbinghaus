# 文档骨架创建（atomic）

> **引用方式**：在 step 的文档落盘步骤中引用 `atomic/docs/doc-scaffold.md`

## 目录基准（强制）

**文档沉淀目录始终相对于工作空间根目录**，而非单个仓库目录。

**目录结构**：`{workspace}/docs/design/{YYYY}/{MM}/{功能}/`

```
docs/design/
├── 2025/
│   └── 12/
│       ├── BBS自动登录接口/
│       └── AB环境部署拆分/
├── 2026/
│   └── 01/
│       └── 敏感词拦截/
└── old/  # 历史归档目录
```

| 场景 | 正确路径 | 错误路径 |
|------|---------|---------|
| 新建文档 | `docs/design/2026/01/敏感词拦截/` | `docs/design/敏感词拦截-2026-01-19/` |
| 工作空间多仓库 | `{workspace}/docs/design/...` | `{workspace}/{repo}/docs/design/...` |

> **原因**：按年/月归档避免同级目录过多，便于按时间回溯。
>
> **识别方法**：检查工作空间根目录是否存在 `.agents/` 或 `docs/design/` 目录，以此为锚点。

## 功能文档目录推导

1. 若会话上下文中已明确 `{功能文档目录}`：
   - 先检查目录是否存在且有 `.md` 文件
   - **目录为空或不存在** → 直接从 Step1 开始创建，无需进度识别
   - **目录有 .md 文件** → 引用 `atomic/checks/progress-check.md` 识别当前进度
2. 否则按默认规则推导：`docs/design/{YYYY}/{MM}/{功能}/`（取当前年月）
3. 仅当无法可靠推断或检测到目录冲突时才向用户提问

> ⚠️ **禁止假设**：目录存在且有文件不等于文档完整，必须验证核心文档的完整性。

## 文档清单与模板

| 模式 | 文档名 | 模板文件 | 产出步骤 | 必须 |
|------|--------|----------|----------|------|
| feature | `README.md` | `README.tpl.md` | step1 | ✓ **索引入口** |
| feature | `原始需求.md` | `原始需求.tpl.md` | step1 | ✓ |
| feature | `需求设计文档.md` | `需求设计文档.tpl.md` | step1 | ✓ |
| feature | `设计方案.md` | `设计方案.tpl.md` | step2 | ✓ |
| feature | `执行步骤.md` | `执行步骤.tpl.md` | step2/3 | ✓ |
| feature | `接口文档.md` | `接口文档.tpl.md` | step2/3 | 对外时 |
| feature | `测试接口.md` | `测试接口.tpl.md` | step4 | ✓ |
| small | `README.md` | `README.tpl.md` | - | ✓ **索引入口** |
| small | `需求方案记录.md` | `需求方案记录.tpl.md` | - | ✓ |
| small | `执行步骤.md` | `执行步骤.tpl.md` | - | ✓ |
| bugfix | `README.md` | `README.tpl.md` | - | ✓ **索引入口** |
| bugfix | `需求方案记录.md` | `需求方案记录.tpl.md` | - | ✓ |
| bugfix | `执行步骤.md` | `执行步骤.tpl.md` | - | ✓ |

> **模板目录**：`atomic/templates/`，通用原则见 `_principles.md`

## 落盘检查点（强制）

每个 step/模式 的"文档落盘"环节执行后，**必须输出落盘确认**：

```markdown
## 📁 文档已落盘
- [x] `{path}/文件1.md`
- [x] `{path}/文件2.md`
- ...
```

> ⚠️ **阻塞规则**：未完成落盘，禁止输出 Step Completion Gate。详见 `conventions.md`。
