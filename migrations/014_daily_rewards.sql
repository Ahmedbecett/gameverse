-- R114: daily reward + login streak retention system
CREATE TABLE IF NOT EXISTS gameverse.daily_streaks (
  user_id        uuid PRIMARY KEY REFERENCES gameverse.users (id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0,
  longest_streak integer NOT NULL DEFAULT 0,
  points_total   integer NOT NULL DEFAULT 0,
  last_claim_date date,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
INSERT INTO gameverse.achievements (key, name, name_ar, description, description_ar, icon, threshold) VALUES
  ('streak-3',  'Kindled',     'شعلة صغيرة',  'Claimed the daily reward 3 days in a row.',  'طالبْتَ بالمكافأة اليومية 3 أيام متتالية.',  '🔥', 3),
  ('streak-7',  'Blazing',     'لهيب',        'Claimed the daily reward 7 days in a row.',  'طالبْتَ بالمكافأة اليومية 7 أيام متتالية.',  '☄️', 7),
  ('streak-30', 'Unstoppable', 'لا يُوقف',    'Claimed the daily reward 30 days in a row.', 'طالبْتَ بالمكافأة اليومية 30 يوماً متتالية.', '🌋', 30)
ON CONFLICT (key) DO NOTHING;
