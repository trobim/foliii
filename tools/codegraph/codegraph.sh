#!/usr/bin/env bash
# Interroge l'index du code (CodeGraph). Installe l'outil et construit l'index au premier appel,
# puis met l'index à jour avant chaque question. Mode d'emploi : docs/carte-du-code.md.
set -euo pipefail

ici="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
racine="$(cd "$ici/../.." && pwd)"

# Aucune statistique envoyée, aucun téléchargement en dehors de npm.
export DO_NOT_TRACK=1 CODEGRAPH_TELEMETRY=0 CODEGRAPH_NO_DOWNLOAD=1
# Pas de hooks git posés par `init`, pas de module natif venu d'ailleurs.
export CODEGRAPH_FORCE_WATCH=1
unset CODEGRAPH_NO_WATCH CODEGRAPH_KERNEL_PATH

# Version et empreintes figées par package-lock.json ; aucun script d'installation n'est lancé.
version="$(sha256sum "$ici/package-lock.json" | cut -c1-12)"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/foliii-codegraph"
outil="$cache/$version"
cg="$outil/node_modules/.bin/codegraph"
mkdir -p "$cache"

# Un seul appel à la fois installe et indexe : un index à moitié construit répondrait « introuvable ».
exec 9>"$cache/verrou"
if command -v flock >/dev/null; then
  flock -w 120 9 || { echo "codegraph.sh : un autre appel bloque l'index depuis 2 minutes." >&2; exit 1; }
fi

if [ ! -d "$outil" ]; then
  tmp="$(mktemp -d "$cache/.install-XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  cp "$ici/package.json" "$ici/package-lock.json" "$tmp/"
  npm ci --prefix "$tmp" --ignore-scripts --no-audit --no-fund >&2 9>&-
  # npm réussit même si le paquet de la plateforme (optionnel) manque.
  ls -d "$tmp"/node_modules/@colbymchenry/codegraph-* >/dev/null
  mv "$tmp" "$outil"
fi

cd "$racine"
# `.codegraph/complet` n'existe qu'après une indexation allée au bout.
if [ ! -f .codegraph/complet ]; then
  rm -rf .codegraph
  "$cg" init . --yes --local-only >&2 9>&-
  touch .codegraph/complet
elif ! "$cg" sync . >/dev/null 2>&1 9>&-; then
  echo "codegraph.sh : index non mis à jour, réponse peut-être ancienne." >&2
fi
exec 9>&-

[ $# -gt 0 ] || set -- status
# `install` et `upgrade` modifieraient la configuration des agents ou la version figée.
case "$1" in
  explore | node | query | callers | callees | impact | implementations | files | status | cycles | index) ;;
  *)
    echo "codegraph.sh : commande « $1 » non prévue (voir docs/carte-du-code.md)." >&2
    exit 2
    ;;
esac
exec "$cg" "$@"
