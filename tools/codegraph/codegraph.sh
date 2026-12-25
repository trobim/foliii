#!/usr/bin/env bash
# Interroge l'index du code (CodeGraph). Installe l'outil et construit l'index au premier appel,
# puis met l'index à jour avant chaque question. Mode d'emploi : docs/carte-du-code.md.
set -euo pipefail

ici="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
racine="$(cd "$ici/../.." && pwd)"

# Aucune statistique envoyée, aucun téléchargement en dehors de npm.
export DO_NOT_TRACK=1 CODEGRAPH_TELEMETRY=0 CODEGRAPH_NO_DOWNLOAD=1

# Version et empreintes figées par package-lock.json ; aucun script d'installation n'est lancé.
version="$(sha256sum "$ici/package-lock.json" | cut -c1-12)"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/foliii-codegraph"
outil="$cache/$version"
if [ ! -d "$outil" ]; then
  mkdir -p "$cache"
  tmp="$(mktemp -d "$cache/.install-XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  cp "$ici/package.json" "$ici/package-lock.json" "$tmp/"
  npm ci --prefix "$tmp" --ignore-scripts --no-audit --no-fund >&2
  # Deux appels en même temps : le premier arrivé gagne, l'autre jette sa copie.
  mv -T "$tmp" "$outil" 2>/dev/null || [ -d "$outil" ]
  # `exec` plus bas ne déclenche pas le trap : on nettoie ici.
  rm -rf "$tmp"
fi
cg="$outil/node_modules/.bin/codegraph"

cd "$racine"
if [ ! -f .codegraph/codegraph.db ]; then
  "$cg" init . --yes --local-only >&2
else
  "$cg" sync . >/dev/null 2>&1 || echo "codegraph : index non mis à jour, réponse peut-être ancienne." >&2
fi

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
