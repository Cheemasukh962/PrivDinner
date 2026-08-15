-- In-memory catalog in data/catalog.ts is the demo source of truth.
-- This file seeds source_reliability for a future Supabase load.

insert into source_reliability (source_name, capacity_layout, trusted, notes) values
  ('venue_site', 'seated', true, null),
  ('venue_site', 'standing', true, null),
  ('venue_site', 'reception', true, null),
  ('venue_site', 'banquet', true, null),
  ('venue_site', 'theater', true, null),
  ('venue_site', 'classroom', true, null),
  ('ggra', 'seated', true, null),
  ('ggra', 'standing', true, null),
  ('cvent', 'standing', false, 'Cvent max capacity is theater, not reception'),
  ('cvent', 'reception', false, 'Cvent max capacity is theater, not reception'),
  ('the_vendry', 'seated', false, 'Vendry max seated is often theater relabeled'),
  ('the_vendry', 'banquet', false, null),
  ('the_vendry', 'standing', true, null),
  ('the_vendry', 'reception', true, null),
  ('tagvenue', 'seated', true, null),
  ('tagvenue', 'standing', true, null),
  ('opentable', 'seated', true, null),
  ('opentable', 'standing', true, null),
  ('wikipedia', 'seated', false, null),
  ('wikipedia', 'standing', false, null),
  ('phone_transcript', 'seated', true, null),
  ('phone_transcript', 'standing', true, null);
