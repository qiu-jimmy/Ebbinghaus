-- 艾宾浩斯遗忘曲线记忆复习小程序数据库设计
-- 基于微信小程序"我的"页面功能需求

-- 1. 用户表
CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '用户ID',
    openid VARCHAR(100) UNIQUE NOT NULL COMMENT '微信openid',
    unionid VARCHAR(100) COMMENT '微信unionid',
    nickname VARCHAR(50) COMMENT '用户昵称',
    avatar_url VARCHAR(500) COMMENT '头像URL',
    signature VARCHAR(200) COMMENT '个人签名',
    phone VARCHAR(20) COMMENT '手机号',
    email VARCHAR(100) COMMENT '邮箱',
    status TINYINT DEFAULT 1 COMMENT '状态：1-正常，0-禁用',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) COMMENT '用户信息表';

-- 2. 签到记录表
CREATE TABLE check_in_records (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '签到记录ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    check_in_date DATE NOT NULL COMMENT '签到日期',
    check_in_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '签到时间',
    continuous_days INT DEFAULT 1 COMMENT '连续签到天数',
    total_days INT DEFAULT 1 COMMENT '累计签到天数',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_date (user_id, check_in_date)
) COMMENT '签到记录表';

-- 3. 记忆内容分类表
CREATE TABLE memory_categories (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '分类ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    name VARCHAR(50) NOT NULL COMMENT '分类名称',
    description VARCHAR(200) COMMENT '分类描述',
    color VARCHAR(20) DEFAULT '#1890ff' COMMENT '分类颜色',
    sort_order INT DEFAULT 0 COMMENT '排序',
    status TINYINT DEFAULT 1 COMMENT '状态：1-启用，0-禁用',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) COMMENT '记忆内容分类表';

-- 4. 记忆内容表
CREATE TABLE memory_items (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '记忆内容ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    category_id BIGINT COMMENT '分类ID',
    title VARCHAR(200) NOT NULL COMMENT '记忆内容标题',
    content TEXT NOT NULL COMMENT '记忆内容详情',
    content_type TINYINT DEFAULT 1 COMMENT '内容类型：1-文本，2-图片，3-音频，4-视频',
    difficulty_level TINYINT DEFAULT 1 COMMENT '难度等级：1-简单，2-中等，3-困难',
    tags VARCHAR(500) COMMENT '标签，用逗号分隔',
    status TINYINT DEFAULT 1 COMMENT '状态：1-正常，0-已删除',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES memory_categories(id) ON DELETE SET NULL
) COMMENT '记忆内容表';

-- 5. 艾宾浩斯复习计划表
CREATE TABLE ebbinghaus_plans (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '复习计划ID',
    memory_item_id BIGINT NOT NULL COMMENT '记忆内容ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    first_review_date DATE NOT NULL COMMENT '首次复习日期',
    review_dates JSON NOT NULL COMMENT '复习日期列表，基于艾宾浩斯曲线计算',
    current_stage INT DEFAULT 1 COMMENT '当前复习阶段：1,2,4,7,15,30,90,180天',
    total_stages INT DEFAULT 8 COMMENT '总复习阶段数',
    is_completed BOOLEAN DEFAULT FALSE COMMENT '是否已完成所有复习',
    completion_rate DECIMAL(5,2) DEFAULT 0.00 COMMENT '完成率',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (memory_item_id) REFERENCES memory_items(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) COMMENT '艾宾浩斯复习计划表';

-- 6. 复习记录表
CREATE TABLE review_records (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '复习记录ID',
    plan_id BIGINT NOT NULL COMMENT '复习计划ID',
    memory_item_id BIGINT NOT NULL COMMENT '记忆内容ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    review_date DATE NOT NULL COMMENT '复习日期',
    review_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '复习时间',
    stage INT NOT NULL COMMENT '复习阶段',
    mastery_level TINYINT NOT NULL COMMENT '掌握程度：1-完全不记得，2-模糊记得，3-基本掌握，4-完全掌握',
    review_duration INT DEFAULT 0 COMMENT '复习时长（秒）',
    notes TEXT COMMENT '复习笔记',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    FOREIGN KEY (plan_id) REFERENCES ebbinghaus_plans(id) ON DELETE CASCADE,
    FOREIGN KEY (memory_item_id) REFERENCES memory_items(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_plan_stage (plan_id, stage)
) COMMENT '复习记录表';

-- 7. 用户设置表
CREATE TABLE user_settings (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '设置ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    setting_key VARCHAR(50) NOT NULL COMMENT '设置键',
    setting_value TEXT COMMENT '设置值',
    setting_type TINYINT DEFAULT 1 COMMENT '设置类型：1-字符串，2-数字，3-布尔，4-JSON',
    description VARCHAR(200) COMMENT '设置描述',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_key (user_id, setting_key)
) COMMENT '用户设置表';

-- 8. 提醒设置表
CREATE TABLE reminder_settings (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '提醒ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    reminder_type TINYINT NOT NULL COMMENT '提醒类型：1-复习提醒，2-签到提醒，3-学习目标提醒',
    is_enabled BOOLEAN DEFAULT TRUE COMMENT '是否启用',
    reminder_time TIME COMMENT '提醒时间',
    reminder_days JSON COMMENT '提醒日期（周几），如[1,2,3,4,5]表示周一到周五',
    message_template VARCHAR(200) COMMENT '提醒消息模板',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) COMMENT '提醒设置表';

-- 9. 学习统计表
CREATE TABLE learning_statistics (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '统计ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    stat_date DATE NOT NULL COMMENT '统计日期',
    total_memory_items INT DEFAULT 0 COMMENT '总记忆内容数',
    completed_reviews INT DEFAULT 0 COMMENT '完成复习数',
    study_duration INT DEFAULT 0 COMMENT '学习时长（分钟）',
    new_items_added INT DEFAULT 0 COMMENT '新增记忆内容数',
    mastery_rate DECIMAL(5,2) DEFAULT 0.00 COMMENT '掌握率',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_user_date (user_id, stat_date)
) COMMENT '学习统计表';

-- 10. 反馈建议表
CREATE TABLE feedback_suggestions (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '反馈ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    feedback_type TINYINT NOT NULL COMMENT '反馈类型：1-功能建议，2-问题反馈，3-其他',
    title VARCHAR(100) NOT NULL COMMENT '反馈标题',
    content TEXT NOT NULL COMMENT '反馈内容',
    contact_info VARCHAR(100) COMMENT '联系方式',
    status TINYINT DEFAULT 1 COMMENT '状态：1-待处理，2-处理中，3-已处理',
    admin_reply TEXT COMMENT '管理员回复',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) COMMENT '反馈建议表';

-- 11. 权限管理表
CREATE TABLE user_permissions (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '权限ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    permission_type VARCHAR(50) NOT NULL COMMENT '权限类型',
    permission_value BOOLEAN DEFAULT TRUE COMMENT '权限值',
    granted_by BIGINT COMMENT '授权人ID',
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '授权时间',
    expires_at TIMESTAMP COMMENT '过期时间',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by) REFERENCES users(id) ON DELETE SET NULL
) COMMENT '权限管理表';

-- 12. 系统配置表
CREATE TABLE system_configs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '配置ID',
    config_key VARCHAR(50) UNIQUE NOT NULL COMMENT '配置键',
    config_value TEXT COMMENT '配置值',
    config_type TINYINT DEFAULT 1 COMMENT '配置类型：1-字符串，2-数字，3-布尔，4-JSON',
    description VARCHAR(200) COMMENT '配置描述',
    is_public BOOLEAN DEFAULT FALSE COMMENT '是否公开',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) COMMENT '系统配置表';

-- 创建索引
CREATE INDEX idx_users_openid ON users(openid);
CREATE INDEX idx_check_in_user_date ON check_in_records(user_id, check_in_date);
CREATE INDEX idx_memory_items_user ON memory_items(user_id);
CREATE INDEX idx_memory_items_category ON memory_items(category_id);
CREATE INDEX idx_plans_user ON ebbinghaus_plans(user_id);
CREATE INDEX idx_plans_memory_item ON ebbinghaus_plans(memory_item_id);
CREATE INDEX idx_review_records_user ON review_records(user_id);
CREATE INDEX idx_review_records_plan ON review_records(plan_id);
CREATE INDEX idx_learning_stats_user_date ON learning_statistics(user_id, stat_date);
CREATE INDEX idx_feedback_user ON feedback_suggestions(user_id);

-- 插入默认系统配置
INSERT INTO system_configs (config_key, config_value, config_type, description, is_public) VALUES
('ebbinghaus_intervals', '[1,2,4,7,15,30,90,180]', 4, '艾宾浩斯遗忘曲线复习间隔（天）', TRUE),
('max_memory_items_free', '100', 2, '免费用户最大记忆内容数', TRUE),
('max_memory_items_premium', '1000', 2, '付费用户最大记忆内容数', TRUE),
('default_reminder_time', '20:00:00', 1, '默认提醒时间', TRUE),
('app_version', '1.0.0', 1, '应用版本号', TRUE);

-- 插入默认用户设置模板
INSERT INTO user_settings (user_id, setting_key, setting_value, setting_type, description) VALUES
(0, 'review_frequency', '1', 2, '复习频率：1-每天，2-每2天，3-每3天'),
(0, 'difficulty_adjustment', 'true', 3, '是否根据掌握程度调整复习间隔'),
(0, 'auto_reminder', 'true', 3, '是否启用自动提醒'),
(0, 'night_mode', 'false', 3, '是否启用夜间模式'),
(0, 'study_goal_daily', '10', 2, '每日学习目标（分钟）');

