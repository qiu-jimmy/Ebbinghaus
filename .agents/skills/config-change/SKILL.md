---
name: config-change
description: 配置变更流程（自包含）：识别配置入口→评估影响→变更与回滚→验证→记录。
---

# config-change

## When to Use

- 用户请求修改配置（功能开关、参数、部署/运行配置等）

## Inputs

- 目标配置项与期望效果（必须）
- 可选：环境（dev/sit/uat/prd）与发布方式

## Outputs

- 变更清单（配置项、默认值、影响范围）
- 回滚策略
- 验证方式与结果

## Instructions

执行前加载 `reference/instructions.md` 获取详细步骤。

**流程概述**（6 步）：
1. 识别配置影响范围
2. 同步多环境配置
3. 校验格式与内容
4. 配置变更方案确认门禁
5. 更新受影响微服务清单
6. 编写变更日志并自检

## Step Completion Gate

- [ ] 确认应用变更
- [ ] 暂不应用，先补充影响评估/回滚方案
