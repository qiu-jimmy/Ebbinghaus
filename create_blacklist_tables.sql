-- IP黑名单表
CREATE TABLE IF NOT EXISTS `ip_blacklist` (
    `id` bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `ip_address` varchar(64) NOT NULL COMMENT 'IP地址',
    `ban_reason` varchar(500) NOT NULL COMMENT '封禁原因',
    `ban_start_time` datetime NOT NULL COMMENT '封禁开始时间',
    `ban_end_time` datetime DEFAULT NULL COMMENT '封禁结束时间',
    `status` tinyint(4) NOT NULL DEFAULT '1' COMMENT '封禁状态：0-已解封，1-封禁中',
    `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_ip_address_status` (`ip_address`, `status`),
    KEY `idx_ban_end_time` (`ban_end_time`),
    KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='IP黑名单表';

-- API调用记录表
CREATE TABLE IF NOT EXISTS `api_data_record` (
    `id` bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键ID',
    `api_address` varchar(64) NOT NULL COMMENT 'API请求IP地址',
    `api_url` varchar(1000) NOT NULL COMMENT 'API请求路径',
    `create_time` datetime NOT NULL COMMENT '创建时间',
    `call_day_time` varchar(10) DEFAULT NULL COMMENT '调用日期时间（格式：yyyy-MM-dd）',
    `call_hour_time` varchar(13) DEFAULT NULL COMMENT '调用小时时间（格式：yyyy-MM-dd HH）',
    `call_minute_time` varchar(16) DEFAULT NULL COMMENT '调用分钟时间（格式：yyyy-MM-dd HH:mm）',
    `call_second_time` varchar(19) DEFAULT NULL COMMENT '调用秒时间（格式：yyyy-MM-dd HH:mm:ss）',
    `type` tinyint(4) DEFAULT NULL COMMENT '规则类型（1=普通规则触发，2=深度规则触发）',
    `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (`id`),
    KEY `idx_api_address` (`api_address`),
    KEY `idx_create_time` (`create_time`),
    KEY `idx_type` (`type`),
    KEY `idx_call_day_time` (`call_day_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='API调用记录表';
