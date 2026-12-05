# 步骤进度展示（atomic）

> **引用方式**：在 skill 的 instructions 中引用 `atomic/display/progress-display.md`

## 统一格式

每次回复开头输出（当有步骤进度时）：

```markdown
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔷 **Skill 路径**：{skill} → {sub-mode} → {step}

⬡ 进度：{进度条}  ({done}/{total})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Skill 路径示例

| 场景 | Skill 路径 |
|------|-----------|
| 四步流程第2步 | `code-change → mode-feature → step2` |
| 小需求执行中 | `code-change → mode-small → E3` |
| Bug修复 | `code-change → mode-bugfix → E2` |
| 配置变更 | `config-change → step3` |
| 代码走读 | `code-review → step4` |

## 进度条标记

| 标记 | 含义 |
|------|------|
| `[✓]` 或 `[x]` | 已完成 |
| `[>]` | 当前进行中 |
| `[!]` | 阻塞 |
| `[ ]` | 未开始 |

示例：
- 四步流程：`[✓1]─[✓2]─[>3]─[ 4 ]`
- 执行步骤：`[x]E1 -> [x]E2 -> [>]E3 -> [ ]E4`

## 通用约束

- 进度展示必须可复核：包含 `done/total`
- 若步骤被拆分/合并：必须注明原因
- **门禁/待确认由各 skill 自行定义**（不在此处重复）
