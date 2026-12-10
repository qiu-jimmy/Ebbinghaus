USE ebh;

CREATE TABLE IF NOT EXISTS ip_blacklist (
    id BIGINT NOT NULL AUTO_INCREMENT,
    ip_address VARCHAR(64) NOT NULL,
    ban_reason VARCHAR(500) NOT NULL,
    ban_start_time DATETIME NOT NULL,
    ban_end_time DATETIME NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_ip_address_status (ip_address, status),
    KEY idx_ban_end_time (ban_end_time),
    KEY idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS api_data_record (
    id BIGINT NOT NULL AUTO_INCREMENT,
    api_address VARCHAR(64) NOT NULL,
    api_url VARCHAR(1000) NOT NULL,
    create_time DATETIME NOT NULL,
    call_day_time VARCHAR(10) NULL,
    call_hour_time VARCHAR(13) NULL,
    call_minute_time VARCHAR(16) NULL,
    call_second_time VARCHAR(19) NULL,
    type TINYINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_api_address (api_address),
    KEY idx_create_time (create_time),
    KEY idx_type (type),
    KEY idx_call_day_time (call_day_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reminder_settings (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    is_enabled TINYINT(1) NOT NULL DEFAULT 1,
    reminder_time TIME NULL,
    reminder_days VARCHAR(100) NULL,
    message_template VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_reminder_settings_user_id (user_id),
    CONSTRAINT reminder_settings_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS mcp_credentials (
    user_id BIGINT NOT NULL,
    token_digest BINARY(32) NOT NULL,
    token_encrypted VARBINARY(128) NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT mcp_credentials_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
