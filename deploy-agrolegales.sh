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
if [[ ${1:-} == tls || ${1:-} == editor ]]; then
 test -L "$link" && test "$(readlink "$link")" = "$site" || exit 1
 grep -q 'agrolegales.online' "$site"
 if [[ $1 == tls ]];then
 certbot certonly --webroot -w "$dir/acme" --cert-name "$domain" -d "$domain" -d www.$domain --non-interactive --keep-until-expiring --deploy-hook 'nginx -t && systemctl reload nginx'
 fi
 test -s "$cert/fullchain.pem"
 test -s /root/agrolegales-admin.txt
 grep -Eq "^ADMIN_HASH=[a-f0-9]{32}:[a-f0-9]{128}$" "$env"
 cp "$site" "$dir/http.conf"
 cat > "$site" <<'EOF'
limit_req_zone $server_name zone=agrolegales_login:1m rate=1r/s;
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
 add_header X-Content-Type-Options nosniff always;
 add_header X-Frame-Options DENY always;
 add_header Referrer-Policy same-origin always;
 add_header Content-Security-Policy "script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" always;
 proxy_set_header Host $host;
 proxy_set_header X-Forwarded-For $remote_addr;
 proxy_set_header X-Forwarded-Proto $scheme;
 proxy_set_header Forwarded "";
 location = /api/edition/login {
   if ($request_method != POST) { return 405; }
   client_max_body_size 2k;
   limit_req zone=agrolegales_login burst=4 nodelay;
   limit_req_status 429;
   proxy_pass http://127.0.0.1:3017;
 }
 location ~ ^/api/edition/(logout|categories|articles(/[a-zA-Z0-9-]+)?)$ {
   if ($request_method !~ ^(POST|PUT|DELETE)$) { return 405; }
   client_max_body_size 12m;
   proxy_pass http://127.0.0.1:3017;
 }
 location ~* ^/api/(?!edition/?$|edition/session$|edition/photo/[a-z0-9-]+$|mercados$) { return 404; }
 location / {
 if ($request_method !~ ^(GET|HEAD)$) { return 405; }
 proxy_set_header Host $host;
 proxy_set_header X-Forwarded-For $remote_addr;
 proxy_set_header X-Forwarded-Proto $scheme;
 proxy_pass http://127.0.0.1:3017;
 }
}
EOF
 if ! nginx -t; then cp "$dir/http.conf" "$site";exit 1;fi
 if ! grep -qx ADMIN_HTTPS=true "$env"; then
   grep -qx ADMIN_HTTPS=false "$env"
   sed -i 's/^ADMIN_HTTPS=false$/ADMIN_HTTPS=true/' "$env"
   systemctl restart agrolegales
 fi
 curl --retry 6 --retry-connrefused --retry-delay 1 -fsS -H "Host: $domain" -H "X-Forwarded-Proto: https" http://127.0.0.1:3017/api/edition/session | grep -q '"authenticated":false'
 systemctl reload nginx
 sleep 2
 checksites
 for p in / /api/edition /redactor /api/edition/session;do curl --resolve "$domain:443:127.0.0.1" -so /dev/null -w "$p %{http_code}\n" "https://$domain$p";done
 python3 - <<'PY'
import http.client,json,ssl
host='agrolegales.online'
class Local(http.client.HTTPSConnection):
    def connect(self):
        import socket
        self.sock=ssl.create_default_context().wrap_socket(socket.create_connection(('127.0.0.1',443),timeout=10),server_hostname=host)
def check(path,status,body=None,cookie='',origin='https://'+host):
    conn=Local(host,timeout=10)
    conn.request('GET' if body is None else 'POST','/api/edition/'+path,None if body is None else json.dumps(body),{'Content-Type':'application/json','Origin':origin,'Cookie':cookie})
    r=conn.getresponse()
    data=r.read()
    print(path,r.status)
    if r.status!=status: raise RuntimeError(path)
    return r.getheader('Set-Cookie',''),data
check('articles',401,{})
check('categories',401,{})
check('login',403,{},origin='https://example.invalid')
with open('/root/agrolegales-admin.txt') as f:
    header,_=check('login',204,dict(username='admin',password=f.read().strip()))
if not all(x in header for x in ('Secure','HttpOnly','SameSite=Strict')): raise RuntimeError('cookie')
cookie=header.split(';')[0]
if not json.loads(check('session',200,cookie=cookie)[1])['authenticated']: raise RuntimeError('session')
check('logout',204,{},cookie)
if json.loads(check('session',200,cookie=cookie)[1])['authenticated']: raise RuntimeError('logout')
print('OK HTTPS + session + logout')
PY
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
