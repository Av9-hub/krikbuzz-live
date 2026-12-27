#!/usr/bin/env bash
(
  set -euo pipefail
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl gnupg
  sudo systemctl mask mongod.service caddy.service

  add_key() {
    curl -fsSL "$1" | sudo gpg --batch --yes --dearmor -o "/usr/share/keyrings/$2.gpg"
    sudo chmod 644 "/usr/share/keyrings/$2.gpg"
  }
  add_key https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key nodesource
  add_key https://pgp.mongodb.com/server-8.0.asc mongodb-server-8.0
  add_key https://dl.cloudsmith.io/public/caddy/stable/gpg.key caddy-stable-archive-keyring

  echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main' | sudo tee /etc/apt/sources.list.d/nodesource.list
  echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg] https://repo.mongodb.org/apt/ubuntu noble/mongodb-org/8.0 multiverse' | sudo tee /etc/apt/sources.list.d/mongodb-org-8.0.list
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | sudo tee /etc/apt/sources.list.d/caddy-stable.list
  sudo apt-get update --error-on=any
  sudo apt-get install -y 'nodejs=22.*' mongodb-org caddy

  node -v
  node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major !== 22 || minor < 20) process.exit(1)'
  npm -v
  mongod --version | sed -n '1p'
  mongosh --version
  caddy version
  systemctl show mongod caddy -p Id -p LoadState -p ActiveState
)
