# 编码规范（atomic）

> **引用方式**：在实现/修改代码时引用 `atomic/conventions/coding-conventions.md`

## 代码行宽限制（强制建议）

- **最大行宽：90 字符**
- 超出宽度时在语义合适位置换行（函数参数、结构体字段、链式调用、条件判断等）

示例（Go）：

```go
// ✅ 参数换行
func CreateUserWithLongParameterList(
    ctx context.Context,
    userID int64,
    userName string,
    email string,
    phone string,
) error {
    // ...
}

// ✅ 链式调用在操作符后换行
result := client.GetUser(ctx, userID).
    WithCache(cacheTTL).
    WithRetry(3).
    Execute()
```
