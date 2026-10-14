-- Sample development data for the Ngarrangarra-li Walaaybaa Rangers app.
-- Paste into the Supabase SQL Editor and run. Safe to run more than once: rows that
-- already exist (same id) are skipped, and nothing is deleted.
-- No users are created. Categories belong to admin1 and sample observations
-- to carlson, so both accounts must already exist.
-- Generated from server/db/seed-data.ts.

begin;

-- 6 placeholder sites near Walgett
insert into sites (id, name, description, latitude, longitude) values
  ('3d1681f1-8665-4014-8616-c4c959f2aa0c', 'Bird Survey Site 1', 'Placeholder site with sample coordinates near Walgett', -30.0158, 148.1029),
  ('0b5ca4ff-c105-4e29-b09e-48d35c483e25', 'Bird Survey Site 2', 'Placeholder site with sample coordinates near Walgett', -30.0312, 148.1274),
  ('f55137a7-feb4-4920-9c5a-6933beffdb8f', 'Bird Survey Site 3', 'Placeholder site with sample coordinates near Walgett', -30.0467, 148.0951),
  ('45d42fbd-9559-4e42-b86e-3247f18df20e', 'Bird Survey Site 4', 'Placeholder site with sample coordinates near Walgett', -29.9983, 148.1402),
  ('c7299c3c-215e-487b-bf43-a491da9f2d9d', 'Bird Survey Site 5', 'Placeholder site with sample coordinates near Walgett', -30.0621, 148.1518),
  ('093808d3-84dc-4f4e-9364-7bef4c80274e', 'Bird Survey Site 6', 'Placeholder site with sample coordinates near Walgett', -29.9847, 148.0873)
on conflict (id) do nothing;

-- 15 sample species (Gamilaraay/Yuwaalaraay names to be provided by the Rangers)
insert into species (id, "group", common_name, scientific_name) values
  ('b1c8e9a3-e6f1-4e1d-b3fc-62be3a7c7fa1', 'bird', 'Galah', 'Eolophus roseicapilla'),
  ('f4d6202a-39c3-4736-bdb5-36fccb49e498', 'bird', 'Sulphur-crested Cockatoo', 'Cacatua galerita'),
  ('e1c90a7c-f0b5-4e6d-a520-6cc2c9bcf039', 'bird', 'Australian Magpie', 'Gymnorhina tibicen'),
  ('f3a6548f-a438-4ea0-9935-da19c700c7ce', 'bird', 'Laughing Kookaburra', 'Dacelo novaeguineae'),
  ('39ea0edf-419a-4516-86ac-ddfca334ba61', 'bird', 'Willie Wagtail', 'Rhipidura leucophrys'),
  ('108479b7-8703-4e04-a757-376ae3e85aa7', 'bird', 'Masked Lapwing', 'Vanellus miles'),
  ('c8a036b3-3847-4cf9-9320-163fb7ed9549', 'bird', 'Emu', 'Dromaius novaehollandiae'),
  ('61e1ba46-7e8d-4a4f-875f-ca3c23470299', 'bird', 'Brolga', 'Antigone rubicunda'),
  ('5c1d62fb-c154-4597-bc07-6005ba1785aa', 'bird', 'Australian Pelican', 'Pelecanus conspicillatus'),
  ('1b86d6dd-8f05-43e5-9d66-838cdfe5ed8d', 'bird', 'Pacific Black Duck', 'Anas superciliosa'),
  ('c97ab223-6533-4e8f-9716-42aebb67e655', 'bird', 'White-faced Heron', 'Egretta novaehollandiae'),
  ('47927066-f738-4277-b63f-51185f00d1a3', 'bird', 'Little Pied Cormorant', 'Microcarbo melanoleucos'),
  ('74bcb345-76bd-4d91-ad75-77bae961de65', 'turtle', 'Eastern Long-necked Turtle', 'Chelodina longicollis'),
  ('038d54b5-cdc5-4b93-9a81-5113ccd4d088', 'turtle', 'Murray River Turtle', 'Emydura macquarii'),
  ('01815ba1-513b-4222-be99-ce5fd31d852a', 'turtle', 'Broad-shelled Turtle', 'Chelodina expansa')
on conflict (id) do nothing;

-- 4 built-in categories
insert into categories (id, name, description, is_built_in, created_by) values
  ('a830c254-1e4c-46a8-90dd-bbac90d06915', 'Bird Survey', 'Record bird sightings at a survey site', true, (select id from users where lower(username) = 'admin1')),
  ('888790c1-b813-4119-b4e3-441e973565f1', 'Turtle Survey', 'Record measurements and details of a turtle', true, (select id from users where lower(username) = 'admin1')),
  ('da908e1a-7f01-4752-8c4a-6710e5122d4d', 'Turtle Nest Protection', 'Check on a protected turtle nest', true, (select id from users where lower(username) = 'admin1')),
  ('b97b693b-4cf8-4204-a72e-add859736e7d', 'Turtle Sighting', 'Record a turtle seen in the wild', true, (select id from users where lower(username) = 'admin1'))
on conflict (id) do nothing;

-- Version 1 of each category's form
insert into category_versions (id, category_id, version, fields, created_by) values
  ('fd8911bd-4b91-4443-bcf3-d64570b14707', 'a830c254-1e4c-46a8-90dd-bbac90d06915', 1, '[{"key":"birds","label":"Birds","type":"group","repeatable":true,"required":true,"fields":[{"key":"species","label":"Species","type":"species","speciesGroup":"bird","required":true},{"key":"count","label":"Number observed","type":"number","min":1,"required":true},{"key":"waterbird","label":"Waterbird?","type":"boolean","required":true}]}]'::jsonb, (select id from users where lower(username) = 'admin1')),
  ('d8b8060e-6c28-408d-a208-361f0ba30202', '888790c1-b813-4119-b4e3-441e973565f1', 1, '[{"key":"species","label":"Turtle species","type":"species","speciesGroup":"turtle","required":true},{"key":"heightCm","label":"Height","type":"number","unit":"cm","min":0},{"key":"widthCm","label":"Width","type":"number","unit":"cm","min":0},{"key":"weightG","label":"Weight","type":"number","unit":"g","min":0},{"key":"gender","label":"Gender","type":"select","options":[{"value":"male","label":"Male"},{"value":"female","label":"Female"},{"value":"unknown","label":"Unknown"}]},{"key":"age","label":"Age","type":"select","options":[{"value":"hatchling","label":"Hatchling"},{"value":"juvenile","label":"Juvenile"},{"value":"adult","label":"Adult"},{"value":"unknown","label":"Unknown"}]},{"key":"status","label":"Status","type":"select","options":[{"value":"live","label":"Live turtle"},{"value":"live_moved","label":"Live turtle: moved away from danger"},{"value":"dead","label":"Dead turtle"}],"required":true},{"key":"causeOfDeath","label":"Cause of death (write \"unknown\" if not known)","type":"text","requiredWhen":{"field":"status","equals":"dead"}},{"key":"capturedBefore","label":"Has the turtle been captured before?","type":"boolean"},{"key":"hasCaptureMarking","label":"Is there a marking from being captured before?","type":"boolean"}]'::jsonb, (select id from users where lower(username) = 'admin1')),
  ('53de6336-5c17-459e-a177-91f6fdb67315', 'da908e1a-7f01-4752-8c4a-6710e5122d4d', 1, '[{"key":"species","label":"Turtle species","type":"species","speciesGroup":"turtle"},{"key":"protectionStatus","label":"Nest protection status","type":"select","required":true,"options":[{"value":"intact","label":"Intact"},{"value":"damaged","label":"Damaged"},{"value":"missing","label":"Missing"}]},{"key":"nestStatus","label":"Nest status","type":"select","required":true,"options":[{"value":"intact","label":"Intact"},{"value":"partially_excavated","label":"Partially excavated"},{"value":"fully_destroyed","label":"Fully destroyed"}]},{"key":"daysSinceProtected","label":"Days since protecting the nest","type":"number","min":0}]'::jsonb, (select id from users where lower(username) = 'admin1')),
  ('6acfe98b-ed0d-41e1-879e-c6cbec4f9b34', 'b97b693b-4cf8-4204-a72e-add859736e7d', 1, '[{"key":"nestsWithin10m","label":"Number of nests seen within 10 m of your location","type":"number","min":0},{"key":"species","label":"Turtle species","type":"species","speciesGroup":"turtle","required":true},{"key":"age","label":"Age","type":"select","options":[{"value":"hatchling","label":"Hatchling"},{"value":"juvenile","label":"Juvenile"},{"value":"adult","label":"Adult"},{"value":"unknown","label":"Unknown"}]},{"key":"status","label":"Status","type":"select","options":[{"value":"live","label":"Live turtle"},{"value":"live_moved","label":"Live turtle: moved away from danger"},{"value":"dead","label":"Dead turtle"}],"required":true},{"key":"causeOfDeath","label":"Cause of death (write \"unknown\" if not known)","type":"text","requiredWhen":{"field":"status","equals":"dead"}},{"key":"gender","label":"Gender","type":"select","options":[{"value":"male","label":"Male"},{"value":"female","label":"Female"},{"value":"unknown","label":"Unknown"}]},{"key":"wasNesting","label":"Was the turtle nesting?","type":"boolean"}]'::jsonb, (select id from users where lower(username) = 'admin1'))
on conflict (id) do nothing;

-- One complete sample observation per category
insert into observations (id, category_id, category_version_id, status, observed_at, site_id, location_name, latitude, longitude, location_source, notes, data, created_by, updated_by, created_at, updated_at) values
  ('f0dd71fe-bbb5-4775-94ba-ba75b1e17707', 'a830c254-1e4c-46a8-90dd-bbac90d06915', 'fd8911bd-4b91-4443-bcf3-d64570b14707', 'complete', '2026-10-01T07:30:00+10:00'::timestamptz, '3d1681f1-8665-4014-8616-c4c959f2aa0c', null, -30.0158, 148.1029, 'manual', 'Sample data for testing. Not a real observation.', '{"birds":[{"species":"b1c8e9a3-e6f1-4e1d-b3fc-62be3a7c7fa1","count":14,"waterbird":false},{"species":"5c1d62fb-c154-4597-bc07-6005ba1785aa","count":3,"waterbird":true},{"species":"1b86d6dd-8f05-43e5-9d66-838cdfe5ed8d","count":6,"waterbird":true}]}'::jsonb, (select id from users where lower(username) = 'carlson'), (select id from users where lower(username) = 'carlson'), now(), now()),
  ('59d8177a-07e8-4411-9323-ff256628cce8', '888790c1-b813-4119-b4e3-441e973565f1', 'd8b8060e-6c28-408d-a208-361f0ba30202', 'complete', '2026-10-03T09:15:00+10:00'::timestamptz, null, 'Sample river bend', -30.0402, 148.1188, 'manual', 'Sample data for testing. Not a real observation.', '{"species":"74bcb345-76bd-4d91-ad75-77bae961de65","heightCm":7.5,"widthCm":16,"weightG":820,"gender":"female","age":"adult","status":"live","capturedBefore":false,"hasCaptureMarking":false}'::jsonb, (select id from users where lower(username) = 'carlson'), (select id from users where lower(username) = 'carlson'), now(), now()),
  ('45b054d3-0d48-457f-983d-9d7eff241140', 'da908e1a-7f01-4752-8c4a-6710e5122d4d', '53de6336-5c17-459e-a177-91f6fdb67315', 'complete', '2026-10-06T08:00:00+11:00'::timestamptz, null, 'Sample nesting bank', -30.0365, 148.1331, 'manual', 'Sample data for testing. Not a real observation.', '{"species":"038d54b5-cdc5-4b93-9a81-5113ccd4d088","protectionStatus":"intact","nestStatus":"partially_excavated","daysSinceProtected":12}'::jsonb, (select id from users where lower(username) = 'carlson'), (select id from users where lower(username) = 'carlson'), now(), now()),
  ('9b3829a7-477c-48c0-8671-a870abe95652', 'b97b693b-4cf8-4204-a72e-add859736e7d', '6acfe98b-ed0d-41e1-879e-c6cbec4f9b34', 'complete', '2026-10-08T16:45:00+11:00'::timestamptz, '0b5ca4ff-c105-4e29-b09e-48d35c483e25', null, -30.0312, 148.1274, 'manual', 'Sample data for testing. Not a real observation.', '{"nestsWithin10m":2,"species":"038d54b5-cdc5-4b93-9a81-5113ccd4d088","age":"adult","status":"live_moved","gender":"unknown","wasNesting":false}'::jsonb, (select id from users where lower(username) = 'carlson'), (select id from users where lower(username) = 'carlson'), now(), now())
on conflict (id) do nothing;

-- Staff present on the sample observations
insert into observation_staff (observation_id, user_id) values
  ('f0dd71fe-bbb5-4775-94ba-ba75b1e17707', (select id from users where lower(username) = 'carlson')),
  ('59d8177a-07e8-4411-9323-ff256628cce8', (select id from users where lower(username) = 'carlson')),
  ('45b054d3-0d48-457f-983d-9d7eff241140', (select id from users where lower(username) = 'carlson')),
  ('9b3829a7-477c-48c0-8671-a870abe95652', (select id from users where lower(username) = 'carlson'))
on conflict do nothing;

commit;

