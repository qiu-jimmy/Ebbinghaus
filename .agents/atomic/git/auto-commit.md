# Git 自动提交 (atomic)

> **引用方式**：在 flow 的 instructions 中引用 `atomic/git/auto-commit.md`

## 1) 提交触发时机

- 完成所有代码改动。
- 完成所有自测与验证，并已将验证证据写入文档。
- 确认没有遗留的 TODO 或临时改动。

## 2) 提交信息规范 (Conventional Commits)

使用以下格式生成 commit message：
`[AI] type(scope): description`

- **前缀 (Prefix)**: 必须包含 `[AI]` 以标识该提交由 AI 代理生成。
- **type**: 
  - `feat`: 新功能
  - `fix`: 修补 bug
  - `docs`: 文档改变
  - `style`: 格式（不影响代码运行的变动）
  - `refactor`: 重构（即不是新增功能，也不是修改 bug 的代码变动）
  - `test`: 增加测试
  - `chore`: 构建过程或辅助工具的变动
- **scope**: 可选，涉及的模块名称。
- **description**: 简洁的中文描述，字数控制在 20 字以内。

## 3) 执行指令

按照以下顺序执行：

1. `git add .`
2. `git commit -m "{generated_message}"`

## 4) 门禁确认

在执行提交前，必须向用户展示即生成的 commit message 并获取确认。
