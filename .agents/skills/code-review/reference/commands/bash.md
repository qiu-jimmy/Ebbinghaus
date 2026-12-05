# 代码走读命令 - Bash (macOS/Linux)

> **适用环境**：macOS Terminal、Linux Shell、Git Bash
>
> **安全约束**：执行前参考 `atomic/conventions/shell-safety.md`

## 类型 A：分支对比走读（worktree）

```bash
# 1. 获取最新远程
git -c core.pager=cat fetch origin --prune

# 2. 创建 worktree
TIMESTAMP=$(date +%Y%m%d%H%M%S)
git worktree add ".code-review-temp/worktree-${TIMESTAMP}" "{source}"

# 3. 计算 merge-base
MERGE_BASE=$(git -C ".code-review-temp/worktree-${TIMESTAMP}" merge-base "{target}" "{source}")
echo "Merge base: ${MERGE_BASE}"

# 4. 变更文件列表
git -C ".code-review-temp/worktree-${TIMESTAMP}" diff "${MERGE_BASE}..{source}" --name-status

# 5. 统计信息
git -C ".code-review-temp/worktree-${TIMESTAMP}" diff "${MERGE_BASE}..{source}" --stat

# 6. 单文件差异（按需）
git -C ".code-review-temp/worktree-${TIMESTAMP}" diff "${MERGE_BASE}..{source}" -- "path/to/file"

# 7. 冲突预检（可选）
git -C ".code-review-temp/worktree-${TIMESTAMP}" merge --no-commit --no-ff "{target}" && \
git -C ".code-review-temp/worktree-${TIMESTAMP}" merge --abort

# 8. 清理（强制）
git worktree remove ".code-review-temp/worktree-${TIMESTAMP}" --force
```

## 类型 B：合并记录走读

```bash
# 1. 校验 commit
git -c core.pager=cat rev-parse --verify "{merge}"

# 2. 是否 merge commit
git -c core.pager=cat cat-file -p "{merge}" | grep "^parent"

# 3. 文件列表
git -c core.pager=cat show "{merge}" --name-status

# 4. 统计信息
git -c core.pager=cat show "{merge}" --stat

# 5. 父提交差异
git -c core.pager=cat diff "{merge}^1..{merge}^2" --name-status
```

## 通用设置

```bash
# 禁用分页器（避免交互卡住）
export GIT_PAGER=cat

# 非交互模式
export GIT_TERMINAL_PROMPT=0
```
