# 代码走读命令 - PowerShell (Windows)

> **适用环境**：Windows PowerShell、PowerShell Core
>
> **安全约束**：执行前参考 `atomic/conventions/shell-safety.md`

## 类型 A：分支对比走读（worktree）

```powershell
# 1. 获取最新远程
git -c core.pager=cat fetch origin --prune

# 2. 创建 worktree
$Timestamp = Get-Date -Format "yyyyMMddHHmmss"
$WorktreePath = ".code-review-temp\worktree-$Timestamp"
git worktree add $WorktreePath "{source}"

# 3. 计算 merge-base
$MergeBase = git -C $WorktreePath merge-base "{target}" "{source}"
Write-Host "Merge base: $MergeBase"

# 4. 变更文件列表
git -C $WorktreePath diff "$MergeBase..{source}" --name-status

# 5. 统计信息
git -C $WorktreePath diff "$MergeBase..{source}" --stat

# 6. 单文件差异（按需）
git -C $WorktreePath diff "$MergeBase..{source}" -- "path/to/file"

# 7. 冲突预检（可选）
git -C $WorktreePath merge --no-commit --no-ff "{target}"
git -C $WorktreePath merge --abort

# 8. 清理（强制）
git worktree remove $WorktreePath --force
```

## 类型 B：合并记录走读

```powershell
# 1. 校验 commit
git -c core.pager=cat rev-parse --verify "{merge}"

# 2. 是否 merge commit
git -c core.pager=cat cat-file -p "{merge}" | Select-String "^parent"

# 3. 文件列表
git -c core.pager=cat show "{merge}" --name-status

# 4. 统计信息
git -c core.pager=cat show "{merge}" --stat

# 5. 父提交差异
git -c core.pager=cat diff "{merge}^1..{merge}^2" --name-status
```

## 通用设置

```powershell
# 禁用分页器（避免交互卡住）
$env:GIT_PAGER = "cat"

# 非交互模式
$env:GIT_TERMINAL_PROMPT = "0"
```

## 注意事项

- 路径使用双引号包裹（避免空格问题）
- `^` 在 PowerShell 中需转义为 `^^` 或使用反引号 `` ` ``
- 如遇 `^1` 问题，可用 `"{merge}~1"` 替代
