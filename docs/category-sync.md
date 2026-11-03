Category definitions and offline upload
======================================

Open New Observation → Create category. The editor uses Tailwind and the existing
observation field schema. The date, staff and location controls stay in the shared
observation form; they cannot be removed through the category editor.

Saving a definition creates a new immutable category version. Existing observations
retain their categoryVersionId; the edit screen fetches that exact definition,
including definitions belonging to archived categories. No database migration is
needed: the existing categories and category_versions tables support these changes.

W18DAPPLE-23 integration
-----------------------

IndexedDB ObservationDatabase version 3 adds `categories`, keyed by
`categoryVersionId`, with an `id` index. Each saved offline definition has
`pending: true`. `deviceCategories()` exposes the queue; `saveCategory()` attempts
upload and clears the pending marker on success. The queue uploader is intentionally
left to W18DAPPLE-23.

Upload pending definitions in ascending version order within each category, before
uploading observations that reference those versions. POST each definition to
`/api/category-definitions`; IDs are device generated and retrying an already saved
version is idempotent. Updates include `baseVersion`; conflicting edits return 409.
Surface duplicate-name and version conflicts for the user instead of discarding
their queued definitions. Do not call the editor's saveCategory() for queue retries
unless preserving the queued input on a 409: that helper removes a newly rejected
editor save. A sync worker should POST directly and retain conflicts for resolution.

New observations referencing pending category definitions are saved locally even
when online. Archiving is another version with `isArchived: true`; it hides the
category for new entries and preserves older definitions and observations.

Photos are stored as image data URLs in the observation data, with a 5 MB limit
per image. A future dedicated attachment uploader may replace these with asset IDs.
