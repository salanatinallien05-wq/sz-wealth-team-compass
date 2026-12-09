ALTER TABLE public.profiles ALTER COLUMN shift_end SET DEFAULT '18:00';
UPDATE public.profiles
SET shift_end = '18:00', expected_weekly_hours = 40, updated_at = now()
WHERE shift_start = '09:00' AND shift_end = '17:00' AND break_minutes = 60;