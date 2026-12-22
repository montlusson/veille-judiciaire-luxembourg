#!/usr/bin/env bash
# Pousse zip_cache.json (déjà commité) sur main. Si un autre run l'a modifié entre-temps,
# un rebase entre en conflit et bloque tout : on repart d'origin/main et on fusionne
# les deux caches (l'entrée du run courant l'emporte). Réservé à la CI (reset --hard).
set -euo pipefail

message=$(git log -1 --format=%s)
notre=$(mktemp)
cp zip_cache.json "$notre"

for essai in 1 2 3; do
  if git push -q origin HEAD:main; then
    echo "✓ Cache poussé (tentative $essai)"
    exit 0
  fi
  echo "✗ Push refusé (tentative $essai/3) — fusion avec origin/main"
  sleep $((essai * ${ATTENTE:-5}))
  git fetch -q origin main || continue
  git reset -q --hard origin/main
  python3 - "$notre" <<'PY'
import json, sys
from pathlib import Path
cible = Path("zip_cache.json")
cache = json.loads(cible.read_text(encoding="utf-8")) if cible.exists() else {}
cache.update(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")))
cible.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
PY
  git add zip_cache.json
  git diff --cached --quiet || git commit -q -m "$message"
done

echo "::warning::Cache d'extraction non poussé après 3 tentatives (les données sont déjà dans Supabase)."
