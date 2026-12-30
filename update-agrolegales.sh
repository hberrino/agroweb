#!/usr/bin/env bash
# Actualización de código con dependencias ya instaladas, sin tocar MySQL ni secretos.
set -euo pipefail
cd "$(dirname "$0")"
root=/srv/agrolegales
test "$EUID" = 0
test -f "$root/backend/src/server.js"
test -f frontend/dist/index.html
test -f frontend/dist/entrada.js
test -f backend/src/seo.js
cmp package-lock.json "$root/package-lock.json"
systemctl is-active --quiet agrolegales
dest=$(mktemp -d /srv/agrolegales-release.XXXXXX)
mkdir "$dest/old"
cp -R backend/src "$dest/src"
cp -R frontend/dist "$dest/dist"
# Mantener disponibles los recursos de pestañas abiertas en la versión anterior.
cp -rn "$root/frontend/dist/assets/." "$dest/dist/assets/"
chmod -R a+rX "$dest/src" "$dest/dist"
rollback(){
  trap - ERR
  for part in backend/src frontend/dist;do
    name=${part##*/}
    if [[ -d "$dest/old/$name" ]];then
      if [[ -d "$root/$part" ]];then mv "$root/$part" "$dest/failed-$name";fi
      mv "$dest/old/$name" "$root/$part"
    fi
  done
  systemctl restart agrolegales
  echo "Se restauró la versión anterior"
  exit 1
}
trap rollback ERR
for part in backend/src frontend/dist;do
  mv "$root/$part" "$dest/old/"
  mv "$dest/${part##*/}" "$root/$part"
done
systemctl restart agrolegales
curl --retry 10 --retry-connrefused --retry-delay 1 -fs http://127.0.0.1:3017/sitemap.xml -o /dev/null
runuser -u ubuntu -- node check-pages.mjs
trap - ERR
echo "Respaldo: $dest/old"
for d in agrolegales.online hbdigitalstudio.com metodoentrevista.store moonstudio.com.ar;do
  curl --max-time 8 --resolve "$d:443:127.0.0.1" -so /dev/null -w "$d %{http_code}\n" "https://$d/"
done
