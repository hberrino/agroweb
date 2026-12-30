set -euo pipefail
cd "$(dirname "$0")"
site=/etc/nginx/sites-available/zz-agrolegales
link=/etc/nginx/sites-enabled/zz-agrolegales
dir=/srv/agrolegales
env=/etc/agrolegales.env
unit=/etc/systemd/system/agrolegales.service
domain=agrolegales.online
cert=/etc/letsencrypt/live/$domain
checksites(){
 for d in hbdigitalstudio.com metodoentrevista.store moonstudio.com.ar; do
 curl --max-time 8 --resolve "$d:443:127.0.0.1" -so /dev/null -w "$d %{http_code}\n" https://$d/
 done
}
if [[ ${1:-} == tls ]]; then
 test -L "$link" && test "$(readlink "$link")" = "$site" || exit 1
 grep -q 'agrolegales.online' "$site"
 certbot certonly --webroot -w "$dir/acme" --cert-name "$domain" -d "$domain" -d www.$domain --non-interactive --keep-until-expiring --deploy-hook 'nginx -t && systemctl reload nginx'
 cp "$site" "$dir/http.conf"
 cat > "$site" <<'EOF'
server {
 listen 80;
 server_name agrolegales.online www.agrolegales.online;
 location ^~ /.well-known/acme-challenge/ { root /srv/agrolegales/acme; }
 location / { return 301 https://agrolegales.online$request_uri; }
}
server {
 listen 443 ssl;
 server_name agrolegales.online www.agrolegales.online;
 ssl_certificate /etc/letsencrypt/live/agrolegales.online/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/agrolegales.online/privkey.pem;
 if ($host = www.agrolegales.online) { return 301 https://agrolegales.online$request_uri; }
 if ($request_method !~ ^(GET|HEAD)$) { return 405; }
 add_header X-Content-Type-Options nosniff always;
 add_header X-Frame-Options SAMEORIGIN always;
 location ~* ^/redactor { return 404; }
 location ~* ^/api/(?!edition/?$|edition/photo/[a-z0-9-]+$|mercados$) { return 404; }
 location / {
 proxy_set_header Host $host;
 proxy_set_header X-Forwarded-For $remote_addr;
 proxy_set_header X-Forwarded-Proto $scheme;
 proxy_pass http://127.0.0.1:3017;
 }
}
EOF
 if ! nginx -t; then cp "$dir/http.conf" "$site";exit 1;fi
 systemctl reload nginx
 sleep 2
 checksites
 for p in / /api/edition /redactor /api/edition/session;do curl --resolve "$domain:443:127.0.0.1" -so /dev/null -w "$p %{http_code}\n" "https://$domain$p";done
 exit
fi
nginx -t
checksites
for path in "$site" "$link" "$dir" "$env" "$unit" "$cert" /root/agrolegales-admin.txt; do
 if [[ -e $path || -L $path ]];then echo "Ocupado $path";exit 1;fi
done
if getent passwd agrolegales || getent group agrolegales || systemctl cat agrolegales.service 2>/dev/null;then exit 1;fi
test -z "$(ss -ltnH 'sport = :3017')"
test -r /var/lib/mysql/public_key.pem
mysql -NBe "select count(*) from mysql.user where user='agrolegales';select count(*) from information_schema.schemata where schema_name='agrolegales'" | grep -vx 0 && exit 1
mysql -e 'SELECT 1'
useradd --system --user-group -M -d "$dir" -s /usr/sbin/nologin agrolegales
mkdir -m755 "$dir" "$dir/acme"
mkdir -p "$dir/database" "$dir/frontend" "$dir/backend"
cp database/001-edition.sql "$dir/database/"
cp -R backend/src backend/package.json "$dir/backend/"
cp -R frontend/dist frontend/package.json "$dir/frontend/"
cp -R node_modules package*.json "$dir/"
if [[ -d backend/node_modules ]]; then cp -R backend/node_modules "$dir/backend/";fi
install -m644 /var/lib/mysql/public_key.pem "$dir/mysql-public.pem"
umask 077
dbpass=$(openssl rand -hex 32)aB7_
cat > "$env" <<EOF
NODE_ENV=production
PORT=3017
DB_HOST=127.0.0.1
DB_USER=agrolegales
DB_NAME=agrolegales
DB_PASSWORD=$dbpass
DB_PUBLIC_KEY=$dir/mysql-public.pem
ADMIN_USER=admin
ADMIN_HTTPS=false
EOF
(cd /root && /usr/bin/node --input-type=commonjs <<'JS'
const c=require('node:crypto'),s=c.randomBytes(16).toString('hex'),p=c.randomBytes(24).toString('base64url')
require('node:fs').writeFileSync('/root/agrolegales-admin.txt',p+'\n',{flag:'wx',mode:0o600})
console.log('ADMIN_HASH='+s+':'+c.scryptSync(p,s,64,{N:131072,r:8,p:1,maxmem:268435456}).toString('hex'))
console.log('SESSION_SECRET='+c.randomBytes(48).toString('hex'))
JS
) >> "$env"
mysql <<EOF
CREATE DATABASE agrolegales CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE USER 'agrolegales'@'127.0.0.1' IDENTIFIED BY '$dbpass';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,REFERENCES ON agrolegales.* TO 'agrolegales'@'127.0.0.1';
EOF
mysql agrolegales <database/001-edition.sql
mysql agrolegales <database/002-notas-iniciales.sql
mysql agrolegales -e 'select count(*) as notas from articles'
umask 022
cat > "$unit" <<EOF
[Unit]
After=network.target mysql.service
[Service]
User=agrolegales
Group=agrolegales
WorkingDirectory=$dir
EnvironmentFile=$env
ExecStart=/usr/bin/node $dir/backend/src/server.js
Restart=on-failure
RestartSec=10
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
NoNewPrivileges=true
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now agrolegales
sleep 3
curl -fsS http://127.0.0.1:3017/api/edition -o /dev/null
cat > "$site" <<'EOF'
server {
 listen 80;
 server_name agrolegales.online www.agrolegales.online;
 location ^~ /.well-known/acme-challenge/ { root /srv/agrolegales/acme; }
 location / { return 200 "AgroLegales"; }
}
EOF
ln -s "$site" "$link"
if ! nginx -t;then unlink "$link";exit 1;fi
systemctl reload nginx
sleep 2
curl -fsS -H "Host: $domain" http://127.0.0.1/
echo
checksites
