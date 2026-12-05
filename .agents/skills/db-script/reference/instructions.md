# 数据库脚本执行步骤

> **何时查阅**：生成数据库脚本时加载本文件

## 公共约定

引用：
- `reference/conventions.md`（通用规范）
- `reference/adapters/{db_type}.md`（数据库适配器）

## 1) 数据库类型检测（强制）

**自动检测**：
```bash
# 检查 go.mod
grep -E "mongo|mysql|postgres" go.mod

# 检查配置文件
grep -E "mongo_host|mysql_host|postgres_host" conf/*.conf
```

**无法确定时询问用户**。

## 2) 加载适配器（强制）

根据数据库类型加载对应适配器：
- MongoDB → `reference/adapters/mongo.md`
- MySQL → `reference/adapters/mysql.md`
- PostgreSQL → `reference/adapters/postgresql.md`

## 3) 约束与目录（强制）

**统一规则（独立调用或与 code-change 联动均相同）**：脚本**只能**落在文档仓库下对应需求（或缺陷）目录的 `script/` 下，**禁止**使用已废弃的 `docs/db-script/{迭代名称}/...` 等旁路目录。

1. **路径前缀（§0～§1）**  
   用户须按 `.agents/skills/code-change/reference/mode-feature/shared/doc-sedimentation.md` **§0～§1** 明确提供 **文档仓库 / 开发迭代 / 需求名称（mode-bugfix 时可为缺陷名称）/ 前端或后端**；**禁止推测**。

2. **`{数据库名}`**  
   目标库的逻辑名/团队约定标识，**须用户明确给出**；禁止用连接串、IP 或默认 `test`/`db` 等代替。

3. **脚本存放路径（展开写法，须按此书写与落盘）**  
   `{文档仓库}/doc/{开发迭代}/{需求名称}/{前端或后端}/script/{数据库名}/`  
   （与 `doc-sedimentation.md` §1 中 `{功能文档目录}/script/{数据库名}/` 等价；`{需求名称}` 语义见该文件 §0。）

**阻塞**：§0 四项或 `{数据库名}` 任一缺失、含糊 → **禁止**创建目录与脚本文件，仅输出待补充清单向用户索要；不得在代码仓库内另建 `docs/db-script/` 作为替代。

与 code-change 联用时，目录命名在 Step2 设计阶段与用户确认后写入 `设计方案.md` / `执行步骤.md`。

## 4) 生成脚本（强制）

必须包含：
- 头部注释（作者、日期、数据库、执行方式）
- 分段输出（便于追踪执行进度）
- 明确的验证方式

## 5) 风险控制（强制）

- 禁止 `drop` 操作
- 索引使用后台模式
- 数据修复脚本必须附带：
  - 影响范围说明
  - 回滚策略
  - 执行前后验证点

## 6) 门禁（强制）

生成脚本后必须停下，让用户确认：
- 目录/文件名
- 目标数据库与环境
- 执行方式与验证方式

## 7) 变更记录（强制）

- 脚本路径
- 影响范围
- 受影响服务（如适用）
