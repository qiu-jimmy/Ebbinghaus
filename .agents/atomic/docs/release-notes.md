# 微服务更新要求（atomic）

> **引用方式**：当变更影响多个子服务时引用 `atomic/docs/release-notes.md`

## 核心原则（强制）

- 必须明确需要更新的具体微服务
- 禁止只写"某个总服务名"，必须写出实际子服务名称
- 根据代码路径和业务领域判断影响范围

## 常见触发场景（用于判断影响范围）

| 场景 | 通常需要更新 |
|------|--------------|
| API 接口变更 | `csp-api` |
| 权限配置变更 | `csp-api` |
| 业务逻辑变更 | 对应的 `csp-rpc-*` |
| 配置结构变更 | 所有依赖该配置的服务 |

## 常见服务映射（示例）

| 代码路径 | 服务 |
|----------|------|
| `internal/css/*` | `csp-rpc-css` |
| `internal/auth/*` | `csp-rpc-auth` |
| `internal/conversation/*` | `csp-rpc-conversation` |
| `internal/user/*` | `csp-rpc-user` |
| `internal/api/*` | `csp-api` |

## PR/MR 提醒模板

```markdown
## 🔄 需要更新的微服务

- [x] **{service-a}** - {变更简述}
- [x] **{service-b}** - {变更简述}
```
