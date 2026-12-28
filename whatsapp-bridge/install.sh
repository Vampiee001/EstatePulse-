#!/usr/bin/env bash
# Run on the Oracle VM (Ubuntu 22.04/24.04 ARM or x86) after cloning the repo.
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "Docker installed. Log out/in once, then re-run this script."
  exit 0
fi
if [ ! -f .env ]; then
  printf 'BRIDGE_ADMIN_TOKEN=%s\n' "$(openssl rand -hex 24)" > .env
  chmod 600 .env
  echo "Created .env with a random admin token (kept only on this VM)."
fi
mkdir -p data
sudo chown -R 1000:1000 data
docker compose up -d --build
echo "Bridge starting. Watch QR:  docker compose logs -f"
echo "Status page via SSH tunnel: ssh -L 8787:127.0.0.1:8787 ubuntu@<VM-IP>  then http://127.0.0.1:8787/?token=<token in .env>"
