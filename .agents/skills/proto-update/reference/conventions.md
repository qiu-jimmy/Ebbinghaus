# Proto 变更规范

> **引用方式**：修改 `.proto` 文件时引用本文件

## 必须执行的步骤（强制）

1. 修改 `.proto`
2. 执行代码生成命令
3. 校验生成代码与业务代码编译通过

## 常用命令（示例）

优先使用仓库内 `make proto*` 目标：

```bash
# 进入 proto 目录
cd csp-service/pkg/csp/protocol

# 生成指定模块（推荐）
make proto-mod MODULE={模块名}

# 生成指定文件
make proto-file FILES="{模块名}/{模块名}.proto"

# 生成全部（慎用）
make proto
```

若无 Makefile，使用 `protoc`：

```bash
protoc --go_out=paths=source_relative:. \
       --go-grpc_out=paths=source_relative:. \
       {proto文件名}.proto
```

## 最小检查清单（强制）

- [ ] `.proto` 内容已更新
- [ ] 已执行生成命令
- [ ] 生成代码无误
- [ ] 相关业务代码已更新
- [ ] 调用方同步（如需要）

## 兼容性（强制建议）

- 尽量保持向后兼容
- 破坏性变更必须明确标注并给出迁移/回滚策略
