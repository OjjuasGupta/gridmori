CREATE TABLE IF NOT EXISTS daily_events (
  day TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('image_selected', 'guide_generated', 'generation_failed')),
  total INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);
