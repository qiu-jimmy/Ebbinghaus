# 变更日志规范（atomic）

> **引用方式**：在提交代码或写 MR/PR 说明时引用 `atomic/conventions/changelog-conventions.md`

## 推荐提交说明模板

```markdown
feat: {简述变更}

- {主要变更点1}
- {主要变更点2}

🔄 需要更新的微服务：
- {service-a}
- {service-b}

🌍 配置文件变更：
- {path/to/config1}
- {path/to/config2}
```

## 编写原则（强制建议）

- 标题简洁说明变更类型与内容
- 列表化主要变更点
- 明确列出需要更新的微服务
- 明确列出涉及的配置文件
