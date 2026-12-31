#!/usr/bin/env bash
set -euo pipefail

# Les fichiers de déploiement sont désormais versionnés.
cd "$(dirname "$0")"
docker build -t l5r-project:local .
