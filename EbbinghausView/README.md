# 艾宾浩斯记忆助手 - 微信小程序前端

## 项目简介

这是一个基于艾宾浩斯遗忘曲线的记忆助手微信小程序，帮助用户科学地进行记忆和复习。项目严格按照Figma设计稿实现，采用响应式设计，确保在不同设备上都能良好显示。

## 项目结构

```
EbbinghausView/
├── app.js                 # 小程序入口文件
├── app.json              # 小程序全局配置
├── app.wxss              # 全局样式文件
├── sitemap.json          # 站点地图配置
├── project.config.json   # 项目配置文件
├── images/               # 图片资源目录
│   ├── default-avatar.png    # 默认头像
│   ├── share-image.png       # 分享图片
│   └── share-timeline.png    # 朋友圈分享图片
└── pages/                # 页面目录
    ├── login/            # 登录页面
    │   ├── login.wxml    # 页面结构
    │   ├── login.wxss    # 页面样式
    │   ├── login.js      # 页面逻辑
    │   └── login.json    # 页面配置
    ├── mine/             # 我的页面
    │   ├── mine.wxml     # 页面结构
    │   ├── mine.wxss     # 页面样式
    │   ├── mine.js       # 页面逻辑
    │   └── mine.json     # 页面配置
    ├── plan/             # 计划页面
    │   ├── plan.wxml     # 页面结构
    │   ├── plan.wxss     # 页面样式
    │   ├── plan.js       # 页面逻辑
    │   └── plan.json     # 页面配置
    ├── review/           # 复习页面
    │   ├── review.wxml   # 页面结构
    │   ├── review.wxss   # 页面样式
    │   ├── review.js     # 页面逻辑
    │   └── review.json   # 页面配置
    ├── signature/        # 修改签名页面
    │   ├── signature.wxml   # 页面结构
    │   ├── signature.wxss   # 页面样式
    │   ├── signature.js     # 页面逻辑
    │   └── signature.json   # 页面配置
    ├── editEmail/        # 修改邮箱页面
    │   ├── editEmail.wxml   # 页面结构
    │   ├── editEmail.wxss   # 页面样式
    │   ├── editEmail.js     # 页面逻辑
    │   └── editEmail.json   # 页面配置
    ├── editNickname/     # 修改昵称页面
    │   ├── editNickname.wxml   # 页面结构
    │   ├── editNickname.wxss   # 页面样式
    │   ├── editNickname.js     # 页面逻辑
    │   └── editNickname.json   # 页面配置
    └── reviewFrequency/ # 复习频率管理页面
        ├── reviewFrequency.wxml # 页面结构
        ├── reviewFrequency.wxss # 页面样式
        ├── reviewFrequency.js   # 页面逻辑
        ├── reviewFrequency.json # 页面配置
        └── README.md           # 页面说明文档
    └── editCategory/    # 修改分类页面
        ├── editCategory.wxml   # 页面结构
        ├── editCategory.wxss   # 页面样式
        ├── editCategory.js     # 页面逻辑
        └── editCategory.json   # 页面配置
    └── aiDialog/        # AI对话页面
        ├── aiDialog.wxml    # 页面结构
        ├── aiDialog.wxss    # 页面样式
        ├── aiDialog.js      # 页面逻辑
        └── aiDialog.json    # 页面配置
```

## 页面说明

### 登录页面 (pages/login/login)

**功能描述：**
- 微信一键登录功能
- 严格按照Figma设计稿实现
- 深色主题设计，符合现代审美
- 响应式布局，适配不同屏幕尺寸
- 对接后端登录API

**设计特点：**
- 严格按照Figma设计稿还原
- 深色背景 (#18191B)
- 绿色登录按钮 (#1E967D)
- 居中布局设计
- 支持不同设备尺寸适配

**技术实现：**
- WXML：语义化标签，结构清晰
- WXSS：Flexbox布局，响应式设计
- JS：微信登录API对接，后端接口调用
- JSON：页面配置，深色导航栏

### 我的页面 (pages/mine/mine)

**功能描述：**
- 显示用户基本信息（头像、昵称、个人签名）
- 展示学习统计数据（连续签到、累计签到、累计记忆小时）
- 提供功能菜单入口（已规划记忆数、今日需复习数、复习频率管理等）
- 底部导航栏

**设计特点：**
- 严格按照Figma设计稿还原
- 深色主题设计，符合现代审美
- 响应式布局，适配不同屏幕尺寸
- 支持下拉刷新和页面分享

**技术实现：**
- WXML：语义化标签，结构清晰
- WXSS：Flexbox布局，响应式设计
- JS：对接后端API，数据绑定
- JSON：页面配置，支持下拉刷新

### 计划页面 (pages/plan/plan)

**功能描述：**
- 显示待复习数量和已规划数量统计
- 展示记忆内容分类列表（名称、图标、收纳数量、待复习数量）
- 实现分类搜索功能（根据名称模糊搜索）
- 支持清空搜索并恢复完整列表
- 对接后端分类列表和计划信息接口

**设计特点：**
- 严格按照Figma设计稿还原
- 深色背景 (#18191B)
- 搜索框背景 (#222325)
- 分类卡片背景 (#222325)
- 绿色收纳数量 (#1E967D)
- 橙色待复习数量 (#DC662F)

**技术实现：**
- WXML：搜索框组件、分类列表渲染
- WXSS：Flexbox布局，响应式设计
- JS：搜索功能实现，三项接口对接
- JSON：页面配置，自定义导航栏

**核心功能：**

1. **分类列表加载：**
   - 接口地址：`GET /memoryCategory/getCategoryList`
   - 请求头携带 `satoken` 身份验证
   - 返回格式：`MemoryCategoryVO[]`

2. **计划信息加载：**
   - 接口地址：`GET /memoryCategory/getPlanMessage`
   - 请求头携带 `satoken` 身份验证
   - 返回数据：`{PlanedNums, reviewNums}`

3. **分类搜索功能：**
   - 接口地址：`GET /memoryCategory/searchCategory`
   - 请求参数：`keyword` (String)
   - 请求头携带 `satoken` 身份验证
   - 支持实时搜索和确认搜索
   - 搜索框带清空按钮
   - 空搜索自动恢复完整列表

4. **数据管理：**
   - 保存原始完整列表到 `originalCategoryList`
   - 搜索结果显示在 `categoryList`
   - 清空搜索时恢复完整列表
   - 每次页面显示时自动刷新数据

### 修改签名页面 (pages/signature/signature)

**功能描述：**
- 用户可以修改个人签名
- 支持最多50个字符
- 实时输入预览
- 保存后更新用户信息

**设计特点：**
- 深色背景 (#1D1F1E)
- 绿色保存按钮 (#1E967D)
- 深灰色输入框背景 (#303235)
- 完全仿照signature页面样式

**技术实现：**
- WXML：textarea组件，支持自动高度调整
- WXSS：Flexbox布局，深色主题
- JS：输入验证，页面间数据传递
- JSON：自定义导航栏，返回按钮

### 修改邮箱页面 (pages/editEmail/editEmail)

**功能描述：**
- 用户可以修改邮箱地址
- 邮箱格式验证
- 支持最多50个字符
- 保存后更新用户信息

**设计特点：**
- 深色背景 (#1D1F1E)
- 绿色保存按钮 (#1E967D)
- 深灰色输入框背景 (#303235)
- 完全仿照signature页面样式

**技术实现：**
- WXML：input组件，邮箱类型输入
- WXSS：Flexbox布局，深色主题
- JS：邮箱格式验证，页面间数据传递
- JSON：自定义导航栏，返回按钮

### 修改昵称页面 (pages/editNickname/editNickname)

**功能描述：**
- 用户可以修改昵称
- 昵称长度限制（最多20个字符）
- 保存后更新用户信息

**设计特点：**
- 深色背景 (#1D1F1E)
- 绿色保存按钮 (#1E967D)
- 深灰色输入框背景 (#303235)
- 完全仿照signature页面样式

**技术实现：**
- WXML：input组件，文本类型输入
- WXSS：Flexbox布局，深色主题
- JS：昵称验证，页面间数据传递
- JSON：自定义导航栏，返回按钮

### 复习频率管理页面 (pages/reviewFrequency/reviewFrequency)

**功能描述：**
- 查看记忆复习曲线的说明
- 选择标准艾宾浩斯曲线
- 选择自定义复习曲线
- 曲线卡片点击跳转到编辑曲线页面

**设计特点：**
- 严格按照Figma设计稿还原
- 深色背景 (#1D1E20)
- 导航栏背景 (#18191B)
- 卡片背景 (#303235)
- 主题色：绿色 (#1E967D)

**技术实现：**
- WXML：语义化标签，卡片布局
- WXSS：Flexbox布局，响应式设计，rpx单位
- JS：曲线选择功能，页面跳转
- JSON：自定义导航栏配置

### 编辑曲线页面 (pages/editCurve/editCurve)

**功能描述：**
- 新增曲线：创建自定义记忆曲线
- 编辑曲线：修改已有曲线的名称和复习节点
- 添加复习节点：设置每次复习的间隔天数
- 修改复习节点：调整复习间隔天数
- 删除复习节点：移除不需要的复习点
- 自动计算记忆周期和复习次数
- 保存成功后返回列表页面并刷新数据

**设计特点：**
- 严格按照Figma设计稿还原
- 深色背景 (#18191B)
- 卡片背景 (#303235)
- 绿色连接线和按钮 (#1E967D)
- 红色删除按钮 (#FF3B30)

**技术实现：**
- WXML：语义化标签，节点列表展示
- WXSS：Flexbox布局，时间轴样式
- JS：节点管理逻辑，间隔时间计算（Array.join()计算累计天数，如：1,2,4,7）
- JSON：自定义导航栏配置

**核心功能：**
1. 编辑模式判断：通过URL参数`curveId`区分新增/编辑模式
2. 间隔时间计算：将相对间隔转换为累计天数
   - 例如：第2次复习距上次1天，第3次复习距上次2天
   - 转换后：1, 2, 4（第1、2、3次复习的累计天数）
3. 保存接口：
   - 新增模式：调用 `POST /curves/addCurves`
   - 编辑模式：调用 `POST /curves/updateCurves`（携带id参数）
4. 删除接口：
   - 仅在编辑模式下可用
   - 调用 `DELETE /curves/deleteCurves`（传递id参数）
   - 请求头携带 `satoken` 身份验证
5. 页面返回刷新：保存/删除成功后返回列表页面并刷新数据

### 修改分类页面 (pages/editCategory/editCategory)

**功能描述：**
- 修改分类信息：编辑分类的名称、图标和详情
- 分类图标选择：提供多种图标供用户选择（可选）
- 分类名称编辑：支持最多20个字符的分类名称输入
- 分类详情编辑：可选的分类详细描述，支持自动高度调整
- 保存分类信息：验证必填字段后保存修改
- 支持从分类详情页面跳转进入编辑模式

**设计特点：**
- 严格按照Figma设计稿还原（引用：https://www.figma.com/design/gmRp6v4b3r6rqukUawR87b/%E8%AE%B0%E5%BF%86%E5%B0%8F%E7%A8%8B%E5%BA%8F?node-id=261-413）
- 深色背景 (#18191B)
- 导航栏背景 (#1D1F1E)
- 绿色保存按钮 (#1E967D)
- 圆形图标选择区域，深灰色背景 (#222325)
- 输入框背景 (#222325)，圆角15px
- 响应式设计，使用rpx单位适配所有手机

**技术实现：**
- WXML：语义化标签，图标选择弹窗，输入表单
- WXSS：严格按照设计稿样式，使用rpx单位，Flexbox布局
- JS：图标选择逻辑，表单验证，页面间数据传递，后端接口对接
- JSON：自定义导航栏配置，引入fui-icon组件

**核心功能：**
1. 导航栏设计：参考review页面，顶部固定导航，包含返回按钮、标题"修改分类信息"、保存按钮
2. 图标选择器：圆形点击区域，点击弹出图标选择弹窗，提供16个emoji图标供选择
3. 表单验证：分类名称为必填字段，图标为可选字段，详情为可选字段
4. 响应式布局：所有尺寸使用rpx单位，确保在不同屏幕尺寸下正常显示
5. 保存成功提示：使用微信小程序toast提示，2秒后自动返回上一页
6. 页面跳转：从分类详情页面的箭头图标点击跳转进入编辑模式
7. 编辑数据加载：从分类详情页面的箭头图标点击时，调用 /memoryCategory/getEditCategoryDetail 接口获取分类编辑数据并展示

**接口对接：**

#### 1. 获取分类编辑详情

**接口地址：** `GET /memoryCategory/getEditCategoryDetail`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```
categoryId=1
```

**响应数据：**
```json
{
  "code": 1,
  "data": {
    "name": "分类名称",
    "iconUrl": "图标URL",
    "details": "分类详情"
  }
}
```

#### 2. 获取分类信息

**接口地址：** `GET /memoryCategory/searchAllCategory`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```
keyword= (空字符串，获取所有分类)
```

**响应数据：**
```json
{
  "code": 1,
  "data": [
    {
      "id": 1,
      "name": "分类名称",
      "details": "分类详情",
      "iconUrl": "图标URL",
      "collectionNum": 10,
      "userName": "用户名"
    }
  ]
}
```

#### 2. 更新分类信息

**接口地址：** `POST /memoryCategory/updateCategory`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```json
{
  "id": 1,
  "name": "新分类名称",
  "details": "新分类详情",
  "iconUrl": "📚"
}
```

**响应数据：**
```json
{
  "code": 1,
  "msg": "更新成功"
}
```

## 后端API对接

### 用户登录接口

**接口地址：** `POST /api/user/login`

**请求头：**
```json
{
  "Content-Type": "application/json"
}
```

**请求参数：**
```json
{
  "code": "微信登录凭证",
  "encryptedData": "加密数据（可选）",
  "iv": "初始向量（可选）"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "登录成功",
  "data": {
    "token": "用户访问令牌",
    "userInfo": {
      "id": "用户ID",
      "nickname": "用户昵称",
      "avatarUrl": "头像URL",
      "openid": "微信OpenID"
    }
  }
}
```

### 用户信息接口

**接口地址：** `POST /user/mine`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "Authorization": "Bearer {token}"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "success",
  "data": {
    "nickname": "用户昵称",
    "avatarUrl": "头像URL",
    "signature": "个人签名",
    "continuousDays": 3,
    "totalDays": 30,
    "totalHours": 120.5,
    "memoryPlanned": 33,
    "todayReviewNumbers": 300
  }
}
```

### 计划相关接口

#### 1. 获取分类列表

**接口地址：** `GET /memoryCategory/getCategoryList`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**响应数据：**
```json
[
  {
    "id": 1,
    "iconUrl": "图标URL",
    "name": "分类名称",
    "collectNum": 10,
    "reviewNum": 5
  }
]
```

#### 2. 获取计划信息

**接口地址：** `GET /memoryCategory/getPlanMessage`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**响应数据：**
```json
{
  "PlanedNums": 31,
  "reviewNums": 31
}
```

#### 3. 搜索分类

**接口地址：** `GET /memoryCategory/searchCategory`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
- `keyword` (String): 搜索关键词，用于模糊搜索分类名称

**响应数据：**
```json
[
  {
    "id": 1,
    "iconUrl": "图标URL",
    "name": "匹配的分类名称",
    "collectNum": 10,
    "reviewNum": 5
  }
]
```

### 曲线相关接口

#### 1. 获取曲线列表

**接口地址：** `GET /curves/getCurves`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**响应数据：**
```json
{
  "code": 1,
  "msg": "success",
  "data": [
    {
      "id": 1,
      "name": "标准艾宾浩斯曲线",
      "intervalTime": "1,2,4,7,15,25"
    }
  ]
}
```

#### 2. 新增曲线

**接口地址：** `POST /curves/addCurves`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```json
{
  "name": "曲线名称",
  "intervalTime": "1,2,4,7,15,25"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "success"
}
```

#### 3. 更新曲线

**接口地址：** `POST /curves/updateCurves`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```json
{
  "id": 1,
  "name": "曲线名称",
  "intervalTime": "1,2,4,7,15,25"
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "success"
}
```

#### 4. 删除曲线

**接口地址：** `DELETE /curves/deleteCurves`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```json
{
  "id": 1
}
```

**响应数据：**
```json
{
  "code": 200,
  "message": "success"
}
```

#### 5. 获取曲线详情

**接口地址：** `GET /curves/getCurvesDetail`

**请求头：**
```json
{
  "Content-Type": "application/json",
  "satoken": "用户登录token"
}
```

**请求参数：**
```
id=1
```

**响应数据：**
```json
{
  "code": 200,
  "data": {
    "id": 1,
    "name": "标准艾宾浩斯曲线",
    "intervalTime": "1,2,4,7,15,25"
  }
}
```

## 样式设计

### 颜色规范

- **主色调：** #1e9688 (绿色)
- **背景色：** #181a1b (深色)
- **卡片背景：** #22252a (深灰色)
- **文字颜色：** #fbfcfe (白色)
- **次要文字：** #a0a0a0 (灰色)

### 响应式断点

- **小屏设备：** ≤ 375px
- **中屏设备：** 376px - 413px
- **大屏设备：** ≥ 414px

### 字体规范

- **主字体：** 28rpx
- **小字体：** 24rpx
- **大字体：** 32rpx
- **标题字体：** 30rpx

## 开发说明

### 环境要求

- 微信开发者工具
- Node.js (可选，用于构建工具)

### 开发步骤

1. 使用微信开发者工具打开项目
2. 修改 `app.js` 中的 `baseUrl` 为实际API地址
3. 在 `mine.js` 中更新API接口地址
4. 替换 `images/` 目录下的占位图片
5. 在微信开发者工具中预览和调试

### 注意事项

1. **API地址配置：** 需要在 `app.js` 和 `mine.js` 中配置正确的API地址
2. **图片资源：** 需要替换占位图片为实际图片资源
3. **权限配置：** 确保小程序有网络请求权限
4. **域名配置：** 在微信公众平台配置服务器域名

### ⚠️ 重要：memoryItemId 精度丢失问题

**问题描述：**
当后端返回的 `memoryItemId` 是数字类型且超过 JavaScript 安全整数范围时，会在 JSON 序列化/反序列化过程中丢失精度。

**原因：**
- JavaScript 的 `Number.MAX_SAFE_INTEGER` 为 `9007199254740991`（约 9 千万亿）
- 超过此范围的大整数在 JSON 序列化时会丢失精度
- 如果后端在序列化 JSON 时就将大整数转换（如 `Long` 类型转换为 `Number`），前端无法恢复已丢失的精度

**解决方案：**
**后端必须返回字符串类型的 `memoryItemId`，而不是数字类型！**

**后端修改建议：**
1. 在 Java 后端的 VO/DTO 类中，将 `memoryItemId` 字段定义为 `String` 类型，而不是 `Long`
2. 或者在序列化时使用自定义序列化器，将 `Long` 类型的 `memoryItemId` 转换为字符串
3. 例如使用 `@JsonSerialize(using = ToStringSerializer.class)` 注解

**前端已做处理：**
- 前端代码已确保在所有 API 调用中，`memoryItemId` 都以字符串形式传递
- 从后端返回的数据中提取 `memoryItemId` 时，会立即转换为字符串类型
- 但这**无法恢复**在后端序列化时就已经丢失的精度

**验证方法：**
- 检查后端返回的原始 JSON 文本，确认 `memoryItemId` 是否为字符串格式（带引号）
- 如果返回的是数字格式（不带引号），则精度已在后端丢失，需要修改后端代码

## 功能特性

### 已实现功能

- ✅ 微信一键登录
- ✅ 登录页面UI设计
- ✅ 用户信息展示
- ✅ 统计数据展示
- ✅ 功能菜单导航
- ✅ 响应式设计
- ✅ 下拉刷新
- ✅ 页面分享
- ✅ 深色主题
- ✅ 修改签名功能
- ✅ 修改邮箱功能
- ✅ 修改昵称功能
- ✅ 复习频率管理页面
- ✅ 每日复习请求（凌晨2点到次日2点之间首次进入时自动发起）

### 待实现功能

- ⏳ 头像上传
- ⏳ 数据统计图表
- ⏳ 消息推送
- ⏳ 离线缓存
- ⏳ 后端API对接

## 技术栈

- **框架：** 微信小程序原生开发
- **样式：** WXSS (支持Flexbox和Grid)
- **逻辑：** JavaScript ES6+
- **数据：** 微信小程序数据绑定
- **网络：** wx.request API

## 浏览器兼容性

- 微信小程序环境
- 支持iOS 10.0+
- 支持Android 5.0+

### 内容管理页面 (pages/contentManage/contentManage)

**功能描述：**
- 显示“未选/已选”统计（静态版仅展示占位数字）
- 展示分类列表（分类1/分类2/分类3），右侧计数与“更多”装饰线
- 展示某分类下的内容分组卡片（3条“内容标题1”），右侧竖向箭头，行间分割线
- 顶部“规划记忆/添加内容”分段操作（静态版不切换状态）

**设计特点：**
- 严格按照设计稿还原（引用： https://www.figma.com/design/gmRp6v4b3r6rqukUawR87b/%E8%AE%B0%E5%BF%86%E5%B0%8F%E7%A8%8B%E5%BA%8F?node-id=226-34 ）
- 深色背景（#222325），导航背景（#1F2022），统计条/卡片背景（#18191B）
- 强调绿色（#228A71），次级灰（#9A9B9D）、分割线灰（#2F3032/#6D6E70）
- 采用 rpx 单位适配各机型宽度；纯 WXML/WXSS 实现

**技术实现：**
- WXML：语义化结构，导航、自定义分段、分类行、内容卡片
- WXSS：全部使用 rpx，移除 CSS 变量确保小程序兼容；Flex 布局
- JS：仅包含返回按钮交互与生命周期占位；不发起后端请求

### AI对话页面 (pages/aiDialog/aiDialog)

**功能描述：**
- 提供AI智能对话功能
- 用户可以输入问题与AI进行对话
- 显示对话历史记录
- 支持实时对话交互
- 请求后端AI接口进行智能回复
- **新增：支持查看历史会话记录**（点击"看不懂思密达"时自动获取并展示）

**设计特点：**
- 严格按照Figma设计稿还原（引用：https://www.figma.com/design/gmRp6v4b9r6rqukUawR87b/%E8%AE%B0%E5%BF%86%E5%B0%8F%E7%A8%8B%E5%BA%8F?node-id=57-92）
- 深色背景 (#161616)，符合现代审美
- AI消息框背景 (#252525)，圆角 20px
- 用户消息框背景 (#0A84FF)，圆角 20px
- 发送按钮蓝色圆形 (#0A84FF)
- 返回箭头图标样式
- 使用 rpx 单位实现响应式设计，适应所有手机
- 消息区域自动滚动，输入框固定底部

**技术实现：**
- WXML：语义化标签，消息列表渲染，输入表单
- WXSS：严格按照设计稿样式，使用 rpx 单位，Flexbox 布局，响应式设计
- JS：消息发送逻辑，对话历史管理，后端 AI 接口调用框架，历史消息获取和展示
- JSON：自定义导航栏配置，深色主题

**核心功能：**

1. **历史消息获取：**
   - 接口地址：`GET /chat/history/message/list`
   - 请求参数：`chatId` (从reviewQueue获取当前memoryItemId), `type` (固定为0)
   - 请求头携带 `satoken` 身份验证
   - 返回数据：`List<ChatHistoryMessageVO>`，包含 `role` (user/assistant) 和 `content` 字段

2. **消息展示流程：**
   - 点击review页面"看不懂思密达"或"针对该内容提问"按钮 → 调用历史消息API → 获取历史记录 → 传递给AI对话页面 → 展示历史消息 → 继续生成新回复


## 每日复习请求功能

### 功能说明

在凌晨2点到次日2点之间的24小时周期内，用户第一次进入小程序时，会自动向后端发起每日复习请求。

**请求接口：** `GET /dailyReview/getDailyReview`

**功能特点：**
- 自动检测时间范围：在凌晨2点到次日2点之间的24小时周期内
- 首次进入检测：使用本地存储记录，确保每个周期只发起一次请求
- 优先级保证：在首次进入时，每日复习请求会先于其他请求执行完成
- 自动标记：请求完成后（无论成功或失败）会自动标记为已请求，避免重复请求

**实现细节：**
- 时间周期定义：从今天凌晨2:00:00开始，到明天凌晨2:00:00结束（不包含明天2点）
- 日期判断逻辑：如果当前时间 < 2点，则认为是昨天的时间周期；如果 >= 2点，则认为是今天的时间周期
- 请求等待机制：其他页面（如"我的"页面、"计划"页面）在发起请求前会先等待每日复习请求完成

**技术实现：**
- 在 `app.js` 的 `onLaunch` 方法中自动检查并发起请求
- 使用 Promise 机制确保其他请求等待每日复习请求完成
- 使用本地存储（`dailyReview_YYYY-MM-DD`）记录每个周期是否已请求

## 更新日志

### v1.4.0 (2024-12-XX)
- 新增每日复习请求功能
- 实现凌晨2点到次日2点之间首次进入时自动发起请求
- 确保每日复习请求优先于其他请求执行

### v1.3.0 (2024-10-27)
- 新增复习频率管理页面
- 实现曲线选择功能
- 严格按照Figma设计稿还原
- 支持响应式设计
- 添加页面跳转逻辑

### v1.2.0 (2024-01-03)
- 新增修改签名页面
- 新增修改邮箱页面
- 新增修改昵称页面
- 所有编辑页面统一采用signature页面样式
- 实现输入验证功能
- 支持页面间数据传递

### v1.1.0 (2024-01-02)
- 新增登录页面
- 实现微信一键登录功能
- 严格按照Figma设计稿还原登录页面
- 添加响应式设计支持
- 对接后端登录API

### v1.0.0 (2024-01-01)
- 初始版本发布
- 实现我的页面基础功能
- 严格按照Figma设计还原
- 支持响应式设计

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 许可证

MIT License

## 联系方式

如有问题或建议，请联系开发团队。
