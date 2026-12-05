---
name: db-script
description: 通用数据库脚本流程：按规范生成初始化/索引/修复脚本，支持多种数据库类型，自动检测并应用对应适配器。
---

# db-script

## When to Use

- 需要生成数据库脚本：
  - 新增/调整索引
  - 初始化集合/表与基础数据
  - 数据修复/回填
- 支持数据库类型：MongoDB、MySQL、PostgreSQL（可扩展）

## Inputs

- 数据库类型（自动检测或用户指定）
- 脚本类型：索引维护 / 初始化 / 数据修复
- 目标集合/表与字段
- **文档沉淀 §0～§1**：用户须提供「文档仓库 / 开发迭代 / 需求名称（bugfix 时可为缺陷目录名）/ 前端或后端」（**任何**调用方式均必填，禁止推测）
- **数据库名**：目标库逻辑名/约定标识（用户明确给出，禁止推测）
- **脚本目录（展开式）**：`{文档仓库}/doc/{开发迭代}/{需求名称}/{前端或后端}/script/{数据库名}/`（见 `reference/instructions.md` §3）
- 开发者缩写（优先从 git 获取）

任一项缺失 → 仅向用户索要，**禁止**生成或写入脚本文件。

## Outputs

- 生成的脚本文件
- 执行方式与验证方式

## Instructions

执行前加载 `reference/instructions.md` 获取详细步骤。

**数据库类型检测**：
1. 检查项目依赖（go.mod、package.json 等）
2. 检查配置文件（mongo_host、mysql_host 等）
3. 无法确定时询问用户

**适配器加载**：
- MongoDB → `reference/adapters/mongo.md`
- MySQL → `reference/adapters/mysql.md`（预留）
- PostgreSQL → `reference/adapters/postgresql.md`（预留）

## Step Completion Gate

- [ ] 确认脚本并执行
- [ ] 暂不执行，先调整脚本内容
