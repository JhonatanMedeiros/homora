#!/usr/bin/env bash
# Retakes the documentation screenshots in a container with no network: nothing real can be reached,
# the demo services get an example address and a running `pnpm dev` is not disturbed.
#
#   pnpm build && e2e/screenshots/run.sh [name-filter ...]
#
# Linux only: it borrows the host's /usr, Node and Playwright browser instead of building an image.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
node=$(command -v node)
node_home=$(cd "$(dirname "$node")/.." && pwd)
browsers=${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}
image=${HOMORA_SHOTS_IMAGE:-postgres:latest}

# A tmpfs over data/ keeps the developer's own database out of reach.
mkdir -p "$root/data"
exec docker run --rm --network none --cap-add NET_ADMIN \
  -v /usr:/usr:ro -v /etc/fonts:/etc/fonts:ro -v /etc/ssl:/etc/ssl:ro \
  -v /etc/alternatives:/etc/alternatives:ro -v /var/cache/fontconfig:/var/cache/fontconfig:ro \
  -v "$node_home:$node_home:ro" -v "$browsers:$browsers:ro" -v "$root:$root" \
  --tmpfs "$root/data:mode=1777" -w "$root" \
  -e HOME=/tmp -e TZ=America/Sao_Paulo -e PATH="$node_home/bin:/usr/bin:/usr/sbin" -e PLAYWRIGHT_BROWSERS_PATH="$browsers" \
  --entrypoint /bin/bash "$image" -c \
  'ldconfig && ip addr add 192.168.10.10/24 dev lo && exec setpriv --reuid="$1" --regid="$2" --clear-groups "$3" e2e/screenshots/capture.ts "${@:4}"' \
  shots "$(id -u)" "$(id -g)" "$node" "$@"
