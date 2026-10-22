-- R113: two deeper badges for originals loyalty and play endurance
INSERT INTO gameverse.achievements (key, name, name_ar, description, description_ar, icon, threshold) VALUES
  ('original-fan', 'Originals Fan', 'محب الأصليات', 'Played 5 different GameVerse originals.', 'لعبت 5 ألعاب أصلية مختلفة من GameVerse.', '🧬', 5),
  ('marathoner', 'Marathoner', 'عدّاء الماراثون', 'Accumulated 60 minutes of real play time.', 'راكمت 60 دقيقة من زمن اللعب الحقيقي.', '⏳', 60)
ON CONFLICT (key) DO NOTHING;
