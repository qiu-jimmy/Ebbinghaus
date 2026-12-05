---
name: git-commit
description: 专门处理 Git 代码提交。支持自动生成 Conventional Commits 格式的提交信息并执行提交。
---

# git-commit

## When to Use

- 完成代码开发任务后，需要将变更提交到仓库。
- 用户明确要求“提交代码”或“git commit”。
- 作为其他技能（如 code-change）的最后一步执行逻辑。

## Inputs

- 变更说明（可选，如果不提供则根据当前上下文自动生成）
- 涉及范围 (scope)

## Instructions

执行前加载 `atomic/git/auto-commit.md` 获取提交规范。

**流程**：
1. **收集变更信息**：识别当前已修改的文件及核心改动点。
2. **生成预览**：根据规范生成 `type(scope): description` 格式的提交信息。
3. **用户确认**：展示生成的提交信息，等待用户确认。
4. **执行提交**：用户确认后执行 `git add .` 和 `git commit`。

## Step Completion Gate

引用 `atomic/gates/step-completion-gate.md`

- [ ] 已生成预览并获得用户确认
- [ ] 已成功执行提交指令
