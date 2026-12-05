# PostgreSQL 适配器

> **何时加载**：数据库类型为 PostgreSQL 时加载本文件
> **状态**：预留，待完善

## 文件扩展名

`.sql`

## 执行方式

```bash
psql -U {username} -d {database_name} -f {脚本文件名}.sql
```

## 头部模板

```sql
-- PostgreSQL 脚本：{功能描述}
-- 作者：{开发者缩写}
-- 日期：{YYYY-MM-DD}
-- 数据库：{database_name}
-- 执行方式：psql -U {username} -d {database_name} -f {脚本文件名}.sql
```

## 特定约束

### 索引操作

```sql
-- 创建索引（使用 CONCURRENTLY 不阻塞）
CREATE INDEX CONCURRENTLY idx_field ON table_name (field);
```

### 事务包装

```sql
BEGIN;
-- ... 操作 ...
COMMIT;
-- 或 ROLLBACK;
```

## 测试数据头部模板

```sql
-- ⚠️ 仅限测试环境使用，禁止在生产环境执行！
-- ⚠️ WARNING: FOR TEST ENVIRONMENT ONLY, DO NOT EXECUTE IN PRODUCTION!
-- ============================================
-- PostgreSQL 脚本：{功能描述} - 测试数据
-- 作者：{开发者缩写}
-- 日期：{YYYY-MM-DD}
-- 数据库：{database_name}
-- ============================================
```
