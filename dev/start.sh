#!/usr/bin/env bash
# Local test with Docker: MariaDB with sample data and Adminer with the plugin.
#   18437 default options, 18438 read only (user site_ro), 18439 theme slate
set -euo pipefail
cd "$(dirname "$0")"
VERSION=6.3.4
SHA256=381360f0f04268ef271cd8a1c4f8e709c689e875381e3b94512a1bdd6d44daa2
mkdir -p .cache
if [ ! -f ".cache/adminer-$VERSION.php" ]; then
  curl -fsSL "https://github.com/vrana/adminer/releases/download/v$VERSION/adminer-$VERSION-mysql.php" -o .cache/download
  echo "$SHA256  .cache/download" | shasum -a 256 -c - >/dev/null || { echo "Unexpected sha256 of Adminer" >&2; exit 1; }
  mv .cache/download ".cache/adminer-$VERSION.php"
fi
AXE=4.14.1
if [ ! -f ".cache/axe-$AXE.js" ]; then
  curl -fsSL "https://registry.npmjs.org/axe-core/-/axe-core-$AXE.tgz" | tar xzO package/axe.min.js > .cache/download
  echo "29348999450cdf2849a8e70b7912fc2da85a849da39c0d0d5394f51d4a9ed95c  .cache/download" | shasum -a 256 -c - >/dev/null \
    || { echo "Unexpected sha256 of axe-core" >&2; exit 1; }
  mv .cache/download ".cache/axe-$AXE.js"
fi
docker network create modern-ui >/dev/null
docker run -d --rm --name modern-ui-db --network modern-ui --network-alias db -e MARIADB_ROOT_PASSWORD=x \
  -e MARIADB_DATABASE=site -e MARIADB_USER=site -e MARIADB_PASSWORD=x mariadb:lts >/dev/null
for m in rw:18437 ro:18438 slate:18439; do
  config=/dev/null; [ "${m%%:*}" = ro ] && config="$PWD/adminer-plugins-readonly.php"
  [ "${m%%:*}" = slate ] && config="$PWD/adminer-plugins-slate.php"
  # phpmyadmin is only used as a PHP image with mysqli
  docker run -d --rm --name "modern-ui-${m%%:*}" --network modern-ui -p "127.0.0.1:${m##*:}:8000" -w /app \
    -v "$PWD/../adminer-plugins:/app/adminer-plugins:ro" -v "$PWD/.cache/adminer-$VERSION.php:/app/index.php:ro" -v "$config:/config.php:ro" \
    --entrypoint sh "${PHP_IMAGE:-phpmyadmin:latest}" \
    -c '[ -s /config.php ] && cp /config.php adminer-plugins.php; exec php -S 0.0.0.0:8000 -t /app' >/dev/null
done
for _ in $(seq 60); do
  docker exec modern-ui-db mariadb -h127.0.0.1 -usite -px site -e 'select 1' >/dev/null 2>&1 && break
  sleep 1
done
docker exec -i modern-ui-db mariadb -uroot -px site < seed.sql
echo "Server db, password x"
echo "http://127.0.0.1:18437/?server=db&username=site&db=site"
echo "http://localhost:18438/?server=db&username=site_ro&db=site   (read only)"
echo "http://slate.localhost:18439/?server=db&username=site&db=site   (theme slate)"
