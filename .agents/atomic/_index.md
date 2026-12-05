# Atomic 组件索引

> 共享组件库，被 skills 按需引用

## 分类目录

| 目录 | 用途 | 组件 |
|------|------|------|
| `gates/` | 门禁机制 | step-completion-gate |
| `display/` | 展示格式 | progress-display |
| `checks/` | 检查逻辑 | complexity-check, mcp-check, impact-assessment, progress-check |
| `conventions/` | 编码/流程约定 | coding-conventions, interface-conventions, changelog-conventions, shell-safety |
| `workflows/` | 流程控制 | execution-flow, change-workstyle, precommit-checklist |
| `docs/` | 文档相关 | doc-scaffold, doc-linkage-update, release-notes, storage-scripts |
| `init/` | 初始化 | service-init |
| `templates/` | 文档模板 | 需求/设计/测试等模板 |

## 引用方式

```markdown
引用 `atomic/{分类}/{组件名}.md`
```

示例：
- `atomic/gates/step-completion-gate.md`
- `atomic/checks/complexity-check.md`
- `atomic/conventions/coding-conventions.md`

## 组件清单

### gates/ - 门禁机制
| 组件 | 用途 |
|------|------|
| `step-completion-gate.md` | 步骤完成门禁，强制人工确认 |

### display/ - 展示格式
| 组件 | 用途 |
|------|------|
| `progress-display.md` | 统一进度展示格式 |

### checks/ - 检查逻辑
| 组件 | 用途 |
|------|------|
| `complexity-check.md` | 复杂度判定，决定是否升级流程 |
| `mcp-check.md` | MCP 服务可用性检查 |
| `impact-assessment.md` | 影响评估，分析变更波及范围 |
| `progress-check.md` | 进度识别，检测文档目录状态与当前步骤 |

### conventions/ - 编码/流程约定
| 组件 | 用途 |
|------|------|
| `coding-conventions.md` | 代码风格与命名约定 |
| `interface-conventions.md` | 接口设计与契约约定 |
| `changelog-conventions.md` | 变更日志格式约定 |
| `shell-safety.md` | Shell 命令安全约束 |

### workflows/ - 流程控制
| 组件 | 用途 |
|------|------|
| `execution-flow.md` | 8 步执行流程框架 |
| `change-workstyle.md` | 变更工作模式（精简提问） |
| `precommit-checklist.md` | 提交前检查清单 |

### docs/ - 文档相关
| 组件 | 用途 |
|------|------|
| `doc-scaffold.md` | 文档落盘目录映射 |
| `doc-linkage-update.md` | 多文档联动更新 |
| `release-notes.md` | 多服务发布说明 |
| `storage-scripts.md` | 存储脚本规范 |

### init/ - 初始化
| 组件 | 用途 |
|------|------|
| `service-init.md` | 服务对象初始化规范 |

### templates/ - 文档模板
| 模板 | 用途 |
|------|------|
| `_principles.md` | 模板通用原则 |
| `原始需求.tpl.md` | 原始需求记录 |
| `需求设计文档.tpl.md` | 需求设计综合文档 |
| `设计方案.tpl.md` | 技术设计方案 |
| `执行步骤.tpl.md` | 执行步骤清单 |
| `执行结果.tpl.md` | 执行结果记录 |
| `接口文档.tpl.md` | API 接口文档 |
| `测试接口.tpl.md` | 测试用例/接口 |
| `需求方案记录.tpl.md` | 需求方案归档 |
