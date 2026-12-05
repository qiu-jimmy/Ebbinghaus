# Proto 变更执行步骤

> **何时查阅**：执行 proto 变更时加载本文件

## 公共约定

引用：
- `atomic/workflows/change-workstyle.md`
- `atomic/display/progress-display.md`
- `reference/conventions.md`（Proto 变更规范）

## 1) 分析变更影响（强制）

- 涉及模块、服务、调用方（含跨仓库/跨语言）
- 变更类型：新增/兼容/破坏性
- 兼容性策略（迁移窗口与回滚）

## 2) 更新 Proto 定义（强制）

- 按 `reference/conventions.md` 执行
- 破坏性变更：必须写清迁移步骤与回滚方案，等待用户确认

## 3) 生成代码（强制）

使用项目内实际命令，优先复用 `make`/脚本入口：

```bash
# 生成指定模块（推荐）
make proto-mod MODULE={模块名}

# 生成指定文件
make proto-file FILES="{模块名}/{模块名}.proto"
```

若无统一入口：
```bash
protoc --go_out=paths=source_relative:. \
       --go-grpc_out=paths=source_relative:. \
       {proto文件名}.proto
```

## 4) 同步业务代码（强制）

- 更新依赖新结构的业务逻辑、调用方与测试
- 多服务/多仓库调用方：列出清单与同步策略

## 5) 更新微服务与日志（强制）

- 标注需重启/需发布/需联调的服务
- 引用 `atomic/docs/release-notes.md`
- 引用 `atomic/conventions/changelog-conventions.md`
- 引用 `atomic/workflows/precommit-checklist.md`

## 方案确认门禁（强制）

破坏性变更或影响多调用方时，必须输出：
- 变更清单（含 breaking 标记）
- 兼容性策略
- 生成代码命令
- 受影响微服务/调用方清单
- 验证计划
