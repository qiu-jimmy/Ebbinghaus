# MongoDB 适配器

> **何时加载**：数据库类型为 MongoDB 时加载本文件

## 文件扩展名

`.js`

## 执行方式

```bash
mongo {database_name} < {脚本文件名}.js
```

## 特定约束

### 索引操作

```javascript
db.getCollection("{collection}").createIndex(
  { field: 1 },
  {
    name: "{index_name}",
    unique: true,
    background: true    // 必须：后台创建，不阻塞
  }
);
```

### 索引脚本内容边界

- 索引维护脚本：**仅允许** `createIndex()/dropIndex()`
- 不得夹带数据修改

### 初始化数据

使用 `upsert` 避免重复插入错误：
```javascript
db.collection.updateOne(
  { _id: "unique_key" },
  { $setOnInsert: { field: "value" } },
  { upsert: true }
);
```

## DataGrip 旧 Shell 兼容（按需）

若脚本需在 DataGrip MongoDB 控制台执行：
- 避免 `array.concat()`（直接声明完整数组）
- 避免 `array.forEach()`（用传统 for 循环）
- 避免表情符号

## 头部模板

```javascript
// MongoDB 脚本：{功能描述}
// 作者：{开发者缩写}
// 日期：{YYYY-MM-DD}
// 数据库：{database_name}
// 执行方式：mongo {database_name} < {脚本文件名}.js
```

## 测试数据头部模板

```javascript
// ⚠️ 仅限测试环境使用，禁止在生产环境执行！
// ⚠️ WARNING: FOR TEST ENVIRONMENT ONLY, DO NOT EXECUTE IN PRODUCTION!
// ============================================
// MongoDB 脚本：{功能描述} - 测试数据
// 作者：{开发者缩写}
// 日期：{YYYY-MM-DD}
// 数据库：{database_name}
// 执行方式：mongo {database_name} < {脚本文件名}.js
// ============================================
```

## 进度输出

使用 `print()` 输出执行进度：
```javascript
print("Step 1: Creating indexes...");
// ... 操作 ...
print("Step 1: Done");
```
