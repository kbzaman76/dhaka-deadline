#!/bin/bash
# Puts the game server on a machine that has other sites on it, away from all of them: its own folder and service, a throwaway user that exists
# only while it runs, one processor core
# and 800 MB of memory at most, reachable only from the machine itself (nginx stands in front of it). Safe to run again for an update.
#   bash install.sh <folder with index.mjs, dist, node_modules> <allowed page domains, comma separated>
set -euo pipefail
from=$(cd "$1" && pwd); origins=$2; home=/opt/deadline; data=/var/lib/deadline; port=8777
if ! systemctl is-active -q deadline && ss -ltn | grep -q ":$port "; then echo "port $port is taken, nothing was changed"; exit 1; fi
mkdir -p "$home/bin"
cp -f "$(readlink -f "$(command -v node)")" "$home/bin/node.new"; mv -f "$home/bin/node.new" "$home/bin/node"
rm -rf "$home/dist" "$home/node_modules"; cp -r "$from/index.mjs" "$from/package.json" "$from/dist" "$from/node_modules" "$home/"
chown -R root:root "$home"; chmod -R a+rX "$home"
umask 077
[ -s /etc/deadline.secret ] || echo "GAME_SECRET=$(openssl rand -hex 32)" > /etc/deadline.secret
umask 022
cat > /etc/systemd/system/deadline.service <<U
[Unit]
Description=Dhaka Deadline game server
After=network.target
[Service]
DynamicUser=yes
StateDirectory=deadline
StateDirectoryMode=0700
WorkingDirectory=$home
EnvironmentFile=/etc/deadline.secret
Environment=HOST=127.0.0.1 PORT=$port GAME_DATA=$data GAME_MAX_PLAYERS=200 GAME_ORIGINS=$origins
ExecStart=$home/bin/node --max-old-space-size=512 index.mjs
Restart=always
RestartSec=2
CPUQuota=100%
Nice=5
MemoryMax=800M
OOMScoreAdjust=600
TasksMax=64
LimitNOFILE=8192
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable -q deadline; systemctl restart deadline
for i in $(seq 40); do curl -sf "http://127.0.0.1:$port/api/ws" >/dev/null && break; sleep 0.5; done
echo "service: $(systemctl is-active deadline)"; curl -s "http://127.0.0.1:$port/api/ws" | cut -c1-90; echo
