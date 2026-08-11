#!/usr/bin/env bash
set -Eeuo pipefail

DEPLOY_SOURCE=/opt/ebbinghaus-docker
APP_HOME=/opt/ebbinghaus
APP_CONFIG=/etc/ebbinghaus
APP_LOG=/var/log/ebbinghaus

echo '[1/8] Stop the unused Docker deployment'
if command -v docker >/dev/null 2>&1; then
  if [[ -f "$DEPLOY_SOURCE/docker-compose.yml" ]]; then
    (cd "$DEPLOY_SOURCE" && docker compose down -v) || true
  fi
  systemctl disable --now docker.service docker.socket containerd.service 2>/dev/null || true
fi

echo '[2/8] Install Java, MySQL, Redis and Nginx'
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y openjdk-17-jre-headless mysql-server redis-server nginx curl
systemctl enable --now mysql redis-server nginx

echo '[3/8] Prepare application account and directories'
if ! id ebbinghaus >/dev/null 2>&1; then
  useradd --system --home-dir "$APP_HOME" --shell /usr/sbin/nologin ebbinghaus
fi
install -d -o ebbinghaus -g ebbinghaus -m 0750 "$APP_HOME" "$APP_LOG"
install -d -o root -g ebbinghaus -m 0750 "$APP_CONFIG"
install -o ebbinghaus -g ebbinghaus -m 0640 "$DEPLOY_SOURCE/app.jar" "$APP_HOME/app.jar"

echo '[4/8] Create database and application credentials'
DB_PASSWORD="$(openssl rand -hex 24)"
mysql --protocol=socket <<SQL
CREATE DATABASE IF NOT EXISTS ebh CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'ebh'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER 'ebh'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
GRANT ALL PRIVILEGES ON ebh.* TO 'ebh'@'localhost';
FLUSH PRIVILEGES;
SQL

echo '[5/8] Import schema and data'
TABLE_COUNT="$(mysql --protocol=socket -Nse "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='ebh'")"
if [[ "$TABLE_COUNT" != '0' ]]; then
  echo "Refusing to import into non-empty ebh database (${TABLE_COUNT} tables)." >&2
  exit 20
fi

sed -i 's/ebh\.SPRING_AI_CHAT_MEMORY/ebh.spring_ai_chat_memory/g' "$DEPLOY_SOURCE/init/20-chat-memory-data.sql"
for sql_file in \
  01-schema.sql \
  02-extra-tables.sql \
  11-users-data.sql \
  12-chat-history-data.sql \
  13-check-in-records-data.sql \
  14-memory-categories-data.sql \
  15-memory-curves-data.sql \
  16-memory-items-data.sql \
  17-daily-review-plans-data.sql \
  18-ebbinghaus-plans-data.sql \
  19-memory-categories-items-data.sql \
  20-chat-memory-data.sql; do
  echo "Importing ${sql_file}"
  mysql --protocol=socket --default-character-set=utf8mb4 ebh < "$DEPLOY_SOURCE/init/$sql_file"
done

echo '[6/8] Configure systemd service'
umask 027
cat > "$APP_CONFIG/app.env" <<EOF
SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/ebh?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&useSSL=false
SPRING_DATASOURCE_USERNAME=ebh
SPRING_DATASOURCE_PASSWORD=${DB_PASSWORD}
SPRING_REDIS_HOST=127.0.0.1
SPRING_REDIS_PORT=6379
SPRING_DATA_REDIS_HOST=127.0.0.1
SPRING_DATA_REDIS_PORT=6379
SERVER_ADDRESS=127.0.0.1
SERVER_PORT=8090
LOGGING_FILE_PATH=${APP_LOG}
LOGGING_FILE_NAME=${APP_LOG}/ebbinghaus.log
EOF
chown root:ebbinghaus "$APP_CONFIG/app.env"
chmod 0640 "$APP_CONFIG/app.env"
unset DB_PASSWORD

cat > /etc/systemd/system/ebbinghaus.service <<EOF
[Unit]
Description=Ebbinghaus backend
After=network-online.target mysql.service redis-server.service
Wants=network-online.target
Requires=mysql.service redis-server.service

[Service]
Type=simple
User=ebbinghaus
Group=ebbinghaus
WorkingDirectory=${APP_HOME}
EnvironmentFile=${APP_CONFIG}/app.env
ExecStart=/usr/bin/java -Xms256m -Xmx700m -XX:+ExitOnOutOfMemoryError -jar ${APP_HOME}/app.jar
Restart=always
RestartSec=5
SuccessExitStatus=143

[Install]
WantedBy=multi-user.target
EOF

echo '[7/8] Configure Nginx'
cat > /etc/nginx/sites-available/ebbinghaus <<'EOF'
server {
    listen 80;
    server_name qmemorizezm.top;
    client_max_body_size 50m;

    location / {
        proxy_pass http://127.0.0.1:8090;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/ebbinghaus /etc/nginx/sites-enabled/ebbinghaus
rm -f /etc/nginx/sites-enabled/default
nginx -t

echo '[8/8] Start and summarize'
systemctl daemon-reload
systemctl enable --now ebbinghaus
systemctl restart nginx
sleep 15
systemctl --no-pager --full status ebbinghaus | head -30 || true
echo 'TABLE_COUNTS'
mysql --protocol=socket -Nse "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='ebh' ORDER BY table_name"
echo 'LOCAL_HTTP_STATUS'
curl -sS -o /tmp/ebbinghaus-health-body -w '%{http_code}\n' --max-time 15 http://127.0.0.1/ || true
echo 'NATIVE_DEPLOY_COMPLETE'
