#!/bin/sh
# Copies every observation photo out of Supabase Storage into backups/photos/.
# Run by the nightly backup-photos job, see "Backups and restore" in the README.
set -eu

for name in MIGRATION_DATABASE_URL SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY; do
  if [ -z "$(printenv "$name")" ]; then
    echo "$name is not set. Add it under Settings > CI/CD > Variables (masked, protected)."
    exit 1
  fi
done

bucket="${SUPABASE_PHOTO_BUCKET:-observation-photos}"
out=backups/photos
list=backups/photos.txt
mkdir -p "$out"

# Removed photos are included because their images are kept. A row with no bytes
# is a removal that arrived before its upload, so there is no image to copy.
psql "$MIGRATION_DATABASE_URL" -At -c "select storage_path from photos where size_bytes > 0 order by storage_path" > "$list"

failed=0
while read -r path; do
  mkdir -p "$out/$(dirname "$path")"
  if ! curl --fail --silent --show-error --retry 3 \
    -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
    -o "$out/$path" "$SUPABASE_URL/storage/v1/object/authenticated/$bucket/$path"; then
    echo "Could not download $path"
    failed=$((failed + 1))
  fi
done < "$list"

echo "$(wc -l < "$list" | tr -d ' ') photos, $(du -sh "$out" | cut -f1)"
if [ "$failed" -gt 0 ]; then
  echo "$failed photos are listed in the database but could not be downloaded."
  exit 1
fi
