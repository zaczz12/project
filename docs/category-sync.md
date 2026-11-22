Category definitions and offline upload
======================================

Open New Observation -> Create category. The editor uses Tailwind and the existing
observation field schema. The date, staff and location controls stay in the shared
observation form that cannot be removed through the category editor.

Saving a definition creates a new category version. Existing observations
retain their category ID (categoryVersionId). The edit screen fetches that exact definition,
including definitions from archived categories. No database migration is
needed: the existing categories and category_versions tables support these changes.

W18DAPPLE-23 integration
-----------------------

IndexedDB ObservationDatabase version 3 adds `categories`, keyed by
`categoryVersionId`, with an `id` index. Each definition that is saved offline has
`pending: true`. `deviceCategories()` exposes the queue; `saveCategory()` attempts the
upload and clears the pending marker on success. The queue uploader is revolved
by W18DAPPLE-23.

Uploads for pending observations are sorted in ascending version order, grouped 
by category, before uploading observations that reference those versions. 
POST each definition to `/api/category-definitions`; IDs are device generated and 
retrying an already saved version is idempotent. Updates include `baseVersion`; 
conflicting edits return 409. Surface duplicate-name and version conflicts for 
the user instead of discarding their queued definitions.
saveCategory() not to be called unless for queueing a 409 input. 
The helper removes new editor saves. A sync worker should POST directly and retain
conflicts for resolution.

New observations referencing pending category definitions are saved locally even
when online. Archiving is another version with `isArchived: true`. This hides the
category for new entries and preserves old definitions and observations.

Photos are stored with a 2 MB limit
