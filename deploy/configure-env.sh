#!/usr/bin/env bash
set -euo pipefail
umask 077
file=/etc/krikbuzz/server.env
install -d -m 700 /etc/krikbuzz
if [[ -e $file ]]; then
  echo "Existing environment preserved."
  exit 1
fi
read -rp "Public DNS hostname (without https://): " host
if [[ ! $host =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] ||
   ! getent ahostsv4 "$host" | grep '^85\.211\.181\.200 ' >/dev/null; then
  echo "Check the hostname and Azure public IP."
  exit 1
fi
read -rsp "krikbuzz_app password: " password
echo
encoded=$(printf %s "$password" | node -e 'process.stdout.write(encodeURIComponent(require("fs").readFileSync(0,"utf8")))')
unset password
[[ -n $encoded ]]
secret=$(openssl rand -hex 48)
set -C
cat > "$file" <<EOF
NODE_ENV=production
PORT=4000
CLIENT_ORIGIN=https://$host
TRUST_LOCAL_PROXY=true
MONGODB_URI=mongodb://krikbuzz_app:$encoded@127.0.0.1:27017/krikbuzz?authSource=krikbuzz&replicaSet=rs0
JWT_SECRET=$secret
CLOUDFLARE_WORKERS_FREE=false
MATCH_AI_ENABLED=false
EOF
stat -c '%U:%G %a %n' "$file"
