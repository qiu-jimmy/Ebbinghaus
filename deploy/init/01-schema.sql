CREATE DATABASE IF NOT EXISTS ebh CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ebh;

create table spring_ai_chat_memory
(
    conversation_id varchar(36) not null,
    user_id         bigint      null,
    content         text        not null,
    type            varchar(10) not null,
    timestamp       timestamp   not null,
    constraint TYPE_CHECK
        check (`type` in ('USER','ASSISTANT','SYSTEM','TOOL'))
);

create table chat_history
(
    id         bigint auto_increment comment '主键id'
        primary key,
    chat_id    varchar(225)                         not null comment '会话id',
    title      varchar(512)                         null comment '标题',
    status     tinyint(1) default 1                 null comment '1:正常 0:删除',
    user_id    bigint                               not null,
    created_at timestamp  default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at timestamp  default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间'
)
    comment '会话历史表' charset = utf8mb3;

create table users
(
    id         bigint auto_increment comment '用户ID'
        primary key,
    openid     varchar(100)                        not null comment '微信openid',
    nickname   varchar(50)                         null comment '用户昵称',
    avatar_url varchar(500)                        null comment '头像URL',
    signature  varchar(200)                        null comment '个人签名',
    email      varchar(100)                        null comment '邮箱',
    status     tinyint   default 1                 null comment '状态：1-正常，0-禁用',
    created_at timestamp default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at timestamp default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    constraint openid
        unique (openid)
)
    comment '用户信息表';

create table check_in_records
(
    id              bigint auto_increment comment '签到记录ID'
        primary key,
    user_id         bigint                                  not null comment '用户ID',
    check_in_date   date                                    not null comment '签到日期',
    continuous_days int           default 1                 null comment '连续签到天数',
    total_days      int           default 1                 null comment '累计签到天数',
    created_at      timestamp     default CURRENT_TIMESTAMP not null comment '创建时间',
    total_hours     decimal(5, 1) default 0.0               not null comment '累计小时数',
    study_hours     decimal(2, 1) default 0.0               not null comment '学习时长',
    constraint uk_user_date
        unique (user_id, check_in_date),
    constraint check_in_records_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade
)
    comment '签到记录表';

create index idx_check_in_user_date_desc
    on check_in_records (user_id asc, check_in_date desc);

create table feedback_suggestions
(
    id            bigint auto_increment comment '反馈ID'
        primary key,
    user_id       bigint                              not null comment '用户ID',
    feedback_type tinyint                             not null comment '反馈类型：1-功能建议，2-问题反馈，3-其他',
    title         varchar(100)                        not null comment '反馈标题',
    content       text                                not null comment '反馈内容',
    contact_info  varchar(100)                        null comment '联系方式',
    status        tinyint   default 1                 null comment '状态：1-待处理，2-处理中，3-已处理',
    admin_reply   text                                null comment '管理员回复',
    created_at    timestamp default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at    timestamp default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    constraint feedback_suggestions_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade
)
    comment '反馈建议表';

create table memory_categories
(
    id             bigint auto_increment comment '分类ID'
        primary key,
    user_id        bigint                                 not null comment '用户ID',
    name           varchar(50)                            not null comment '分类名称',
    created_at     timestamp    default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at     timestamp    default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    icon_url       varchar(500) default 'xxx.jpg'         not null comment '图标url',
    details        text                                   null comment '详情',
    collection_num int          default 1                 null comment '收藏数',
    is_original    int          default 0                 null comment '是否原创',
    constraint memory_categories_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade
)
    comment '记忆内容分类表';

create index idx_memory_categories_user_id
    on memory_categories (user_id);

create table memory_curves
(
    id            bigint auto_increment comment '曲线ID'
        primary key,
    user_id       bigint                              not null comment '用户ID',
    total_stages  int       default 8                 null comment '总复习阶段数',
    name          varchar(100)                        not null comment '曲线名称',
    interval_time varchar(100)                        not null comment '间隔时间',
    created_at    timestamp default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at    timestamp default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    constraint memory_curves_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade
)
    comment '曲线表';

create index idx_memory_curves_user_created
    on memory_curves (user_id asc, created_at desc);

create table memory_items
(
    id          bigint auto_increment comment '记忆内容ID'
        primary key,
    user_id     bigint            not null comment '用户ID',
    category_id bigint            null comment '分类ID',
    content     text              not null comment '记忆内容详情(不同模块用/!&隔开)',
    status      tinyint default 1 null comment '状态：1-正常，0-已删除',
    created_at  date              null comment '创建时间',
    updated_at  date              null comment '更新时间',
    hint        varchar(200)      null comment '提示',
    title       varchar(100)      null comment '标题',
    constraint memory_items_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade,
    constraint memory_items_ibfk_2
        foreign key (category_id) references memory_categories (id)
            on delete set null
)
    comment '记忆内容表';

create table daily_review_plans
(
    id                 bigint auto_increment comment '预复习计划ID'
        primary key,
    user_id            bigint                               not null comment '用户ID',
    memory_item_id     bigint                               not null comment '记忆内容ID',
    category_id        bigint                               not null comment '分类ID',
    review_date        date                                 not null comment '复习日期',
    review_stage       int                                  not null comment '复习阶段：1,2,4,7,15,30,90,180天',
    created_at         timestamp  default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at         timestamp  default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    is_completed       tinyint(1) default 0                 null,
    score              int        default 0                 null,
    is_tomorrow_review bigint     default 0                 null,
    constraint daily_review_plans_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade,
    constraint daily_review_plans_ibfk_2
        foreign key (memory_item_id) references memory_items (id)
            on delete cascade,
    constraint daily_review_plans_ibfk_3
        foreign key (category_id) references memory_categories (id)
            on delete cascade
)
    comment '每日预复习计划表';

create index idx_daily_review_memory_item_date
    on daily_review_plans (memory_item_id, review_date);

create index idx_daily_review_user_date_category_completed
    on daily_review_plans (user_id, review_date, category_id, is_completed);

create index idx_daily_review_user_date_completed
    on daily_review_plans (user_id, review_date, is_completed);

create table ebbinghaus_plans
(
    id                bigint auto_increment comment '复习计划ID'
        primary key,
    memory_item_id    bigint                                  not null comment '记忆内容ID',
    user_id           bigint                                  not null comment '用户ID',
    curve_id          bigint        default 1                 not null comment '曲线id',
    first_review_date date                                    not null comment '首次复习日期',
    review_dates      varchar(300)                            not null comment '复习日期列表，基于艾宾浩斯曲线计算',
    current_stage     int           default 1                 null comment '当前复习阶段：1,2,4,7,15,30,90,180天',
    total_stages      int           default 8                 null comment '总复习阶段数',
    is_completed      tinyint(1)    default 0                 null comment '是否已完成所有复习',
    completion_rate   decimal(5, 2) default 0.00              null comment '完成率',
    created_at        timestamp     default CURRENT_TIMESTAMP null comment '创建时间',
    updated_at        timestamp     default CURRENT_TIMESTAMP null on update CURRENT_TIMESTAMP comment '更新时间',
    category_id       bigint                                  null comment '分类id',
    constraint ebbinghaus_plans_ibfk_1
        foreign key (memory_item_id) references memory_items (id)
            on delete cascade,
    constraint ebbinghaus_plans_ibfk_2
        foreign key (user_id) references users (id)
            on delete cascade,
    constraint ebbinghaus_plans_memory_categories_id_fk
        foreign key (category_id) references memory_categories (id)
)
    comment '艾宾浩斯复习计划表';

create index idx_ebbinghaus_plans_memory_item_id
    on ebbinghaus_plans (memory_item_id);

create index idx_ebbinghaus_plans_user_id
    on ebbinghaus_plans (user_id);

create index idx_ebbinghaus_plans_user_memory
    on ebbinghaus_plans (user_id, memory_item_id);

create table memory_categories_items
(
    id          bigint auto_increment comment '主键ID'
        primary key,
    user_id     bigint not null comment '用户ID',
    category_id bigint not null comment '分类ID',
    items_id    bigint not null comment '记忆内容ID',
    constraint memory_categories_items_ibfk_1
        foreign key (user_id) references users (id)
            on delete cascade,
    constraint memory_categories_items_ibfk_2
        foreign key (category_id) references memory_categories (id)
            on delete cascade,
    constraint memory_categories_items_ibfk_3
        foreign key (items_id) references memory_items (id)
            on delete cascade
)
    comment '记忆内容和分类表';

create index idx_memory_categories_items_items_id
    on memory_categories_items (items_id);

create index idx_memory_categories_items_user_category
    on memory_categories_items (user_id, category_id);

create index idx_memory_items_user_category
    on memory_items (user_id, category_id);

create index idx_memory_items_user_category_status_created
    on memory_items (user_id asc, category_id asc, status desc, created_at desc);

