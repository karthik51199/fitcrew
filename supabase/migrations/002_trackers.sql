-- ============================================================
-- FitCrew Phase 2: Trackers Migration
-- Tables: workouts, meals, meal_favorites, water_logs, weight_logs,
--         mood_logs, sleep_logs, xp_transactions
-- Functions: award_xp (public + private), update_logged_date trigger
-- ============================================================

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE public.workouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('yoga', 'walk', 'run', 'meditation', 'gym', 'cycling', 'swimming', 'sports', 'other')),
  custom_label text,
  duration_minutes int NOT NULL CHECK (duration_minutes > 0),
  intensity text NOT NULL CHECK (intensity IN ('light', 'moderate', 'intense')),
  distance numeric,
  distance_unit text CHECK (distance_unit IN ('km', 'miles')),
  notes text,
  xp_earned int NOT NULL DEFAULT 0,
  logged_date date NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  is_clean boolean DEFAULT true,
  description text CHECK (char_length(description) <= 100),
  logged_date date NOT NULL,
  xp_earned int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, meal_type, logged_date)
);

CREATE TABLE public.meal_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  description text NOT NULL CHECK (char_length(description) <= 100),
  is_clean boolean DEFAULT true,
  use_count int DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.water_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  bottles int NOT NULL DEFAULT 0 CHECK (bottles >= 0),
  goal int NOT NULL,
  goal_reached boolean DEFAULT false,
  xp_earned int NOT NULL DEFAULT 0,
  logged_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, logged_date)
);

CREATE TABLE public.weight_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  weight numeric NOT NULL CHECK (weight > 0),
  unit text NOT NULL CHECK (unit IN ('kg', 'lbs')),
  xp_earned int NOT NULL DEFAULT 10,
  logged_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, logged_date)
);

CREATE TABLE public.mood_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  mood int NOT NULL CHECK (mood BETWEEN 1 AND 5),
  journal text CHECK (char_length(journal) <= 280),
  xp_earned int NOT NULL DEFAULT 0,
  logged_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, logged_date)
);

CREATE TABLE public.sleep_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  bedtime timestamptz NOT NULL,
  wake_time timestamptz NOT NULL,
  duration_hours numeric NOT NULL CHECK (duration_hours > 0 AND duration_hours <= 24),
  quality int NOT NULL CHECK (quality BETWEEN 1 AND 5),
  met_goal boolean DEFAULT false,
  xp_earned int NOT NULL DEFAULT 0,
  logged_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, logged_date)
);

CREATE TABLE public.xp_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  amount int NOT NULL,
  source text NOT NULL CHECK (source IN (
    'workout', 'meal', 'water', 'weight', 'mood', 'sleep',
    'streak', 'badge', 'challenge', 'completion_bonus',
    'streak_recovery', 'admin_adjustment'
  )),
  source_id uuid,
  description text,
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_workouts_user_date ON public.workouts (user_id, logged_date);
CREATE INDEX idx_meals_user_date ON public.meals (user_id, logged_date);
CREATE INDEX idx_water_user_date ON public.water_logs (user_id, logged_date);
CREATE INDEX idx_xp_user_created ON public.xp_transactions (user_id, created_at);
CREATE INDEX idx_meal_favorites_user ON public.meal_favorites (user_id);

-- Partial unique index: one completion bonus per user per IST day
CREATE UNIQUE INDEX idx_completion_bonus_daily ON public.xp_transactions (
  user_id, ((created_at AT TIME ZONE 'Asia/Kolkata')::date)
) WHERE source = 'completion_bonus';

-- ============================================================
-- XP FUNCTIONS (two-layer architecture)
-- ============================================================

-- Private: internal XP function — NOT exposed via RPC
-- Called by security definer functions (process_user_catchup, finalize_challenge, recover_streak, badge triggers)
CREATE OR REPLACE FUNCTION private.award_xp_internal(
  p_user_id uuid,
  p_amount int,
  p_source text,
  p_source_id uuid DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_override_created_at timestamptz DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_total bigint;
  new_level int;
BEGIN
  -- Insert XP transaction
  INSERT INTO public.xp_transactions (user_id, amount, source, source_id, description, created_at)
  VALUES (p_user_id, p_amount, p_source, p_source_id, p_description, COALESCE(p_override_created_at, now()));

  -- Update profile total_xp
  UPDATE public.profiles
  SET total_xp = GREATEST(total_xp + p_amount, 0), -- never go below 0
      updated_at = now()
  WHERE id = p_user_id
  RETURNING total_xp INTO new_total;

  -- Recalculate level from XP thresholds (matches constants/levels.js)
  SELECT CASE
    WHEN new_total >= 550000 THEN 20
    WHEN new_total >= 420000 THEN 19
    WHEN new_total >= 310000 THEN 18
    WHEN new_total >= 220000 THEN 17
    WHEN new_total >= 170000 THEN 16
    WHEN new_total >= 130000 THEN 15
    WHEN new_total >= 95000 THEN 14
    WHEN new_total >= 75000 THEN 13
    WHEN new_total >= 58000 THEN 12
    WHEN new_total >= 44000 THEN 11
    WHEN new_total >= 33000 THEN 10
    WHEN new_total >= 24000 THEN 9
    WHEN new_total >= 17000 THEN 8
    WHEN new_total >= 11500 THEN 7
    WHEN new_total >= 7500 THEN 6
    WHEN new_total >= 4500 THEN 5
    WHEN new_total >= 2500 THEN 4
    WHEN new_total >= 1200 THEN 3
    WHEN new_total >= 500 THEN 2
    ELSE 1
  END INTO new_level;

  UPDATE public.profiles
  SET level = new_level
  WHERE id = p_user_id AND level != new_level;
END;
$$;

-- Public: client-facing XP function — exposed via RPC
-- Hardcodes user_id = auth.uid(), validates caps
CREATE OR REPLACE FUNCTION public.award_xp(
  p_amount int,
  p_source text,
  p_source_id uuid DEFAULT NULL,
  p_description text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  -- Block held users
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = current_user_id AND is_held = true) THEN
    RAISE EXCEPTION 'Account is on hold';
  END IF;

  -- Only allow client-callable sources — internal sources (streak, badge, challenge, admin_adjustment, streak_recovery) must go through private.award_xp_internal
  IF p_source NOT IN ('workout', 'meal', 'water', 'weight', 'mood', 'sleep', 'completion_bonus') THEN
    RAISE EXCEPTION 'Source "%" cannot be awarded via client RPC', p_source;
  END IF;

  -- Validate caps (positive amounts only — negative deltas pass through for upsert corrections)
  IF p_amount > 0 THEN
    IF p_source = 'workout' AND p_amount > 200 THEN
      RAISE EXCEPTION 'Workout XP cap is 200';
    END IF;
    IF p_source = 'meal' AND p_amount > 80 THEN
      RAISE EXCEPTION 'Meal XP cap is 80';
    END IF;
    IF p_source = 'water' AND p_amount > 50 THEN
      RAISE EXCEPTION 'Water XP cap is 50';
    END IF;
    IF p_source = 'sleep' AND p_amount > 25 THEN
      RAISE EXCEPTION 'Sleep XP cap is 25';
    END IF;
    IF p_source = 'mood' AND p_amount > 15 THEN
      RAISE EXCEPTION 'Mood XP cap is 15';
    END IF;
    IF p_source = 'weight' AND p_amount > 10 THEN
      RAISE EXCEPTION 'Weight XP cap is 10';
    END IF;
    IF p_source = 'completion_bonus' AND p_amount > 50 THEN
      RAISE EXCEPTION 'Completion bonus cap is 50';
    END IF;
  END IF;

  -- Completion bonus deduplication: only one per IST day
  IF p_source = 'completion_bonus' THEN
    IF EXISTS (
      SELECT 1 FROM public.xp_transactions
      WHERE user_id = current_user_id
        AND source = 'completion_bonus'
        AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = (NOW() AT TIME ZONE 'Asia/Kolkata')::date
    ) THEN
      RETURN; -- already awarded today
    END IF;
  END IF;

  -- Delegate to internal function
  PERFORM private.award_xp_internal(current_user_id, p_amount, p_source, p_source_id, p_description);
END;
$$;

-- ============================================================
-- TRIGGER: update_logged_date
-- Sets streak_last_logged_date on profiles when a tracker entry is inserted/updated for TODAY
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_logged_date()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  -- Only update if the log is for today AND streak_last_logged_date isn't already today
  IF NEW.logged_date = today_ist THEN
    UPDATE public.profiles
    SET streak_last_logged_date = today_ist, updated_at = now()
    WHERE id = NEW.user_id
      AND (streak_last_logged_date IS DISTINCT FROM today_ist);
  END IF;
  RETURN NEW;
END;
$$;

-- Attach trigger to all tracker tables
CREATE TRIGGER trg_update_logged_date_workouts
  AFTER INSERT OR UPDATE ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

CREATE TRIGGER trg_update_logged_date_meals
  AFTER INSERT OR UPDATE ON public.meals
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

CREATE TRIGGER trg_update_logged_date_water
  AFTER INSERT OR UPDATE ON public.water_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

CREATE TRIGGER trg_update_logged_date_weight
  AFTER INSERT OR UPDATE ON public.weight_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

CREATE TRIGGER trg_update_logged_date_mood
  AFTER INSERT OR UPDATE ON public.mood_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

CREATE TRIGGER trg_update_logged_date_sleep
  AFTER INSERT OR UPDATE ON public.sleep_logs
  FOR EACH ROW EXECUTE FUNCTION public.update_logged_date();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mood_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sleep_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;

-- Helper: reusable check for "not held"
-- Used in INSERT policies below

-- All tracker tables: authenticated can read all rows (needed for squad, leaderboard, charts comparisons)
CREATE POLICY "workouts_select" ON public.workouts FOR SELECT TO authenticated USING (true);
CREATE POLICY "meals_select" ON public.meals FOR SELECT TO authenticated USING (true);
CREATE POLICY "meal_favorites_select" ON public.meal_favorites FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "water_select" ON public.water_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "weight_select" ON public.weight_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "mood_select" ON public.mood_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "sleep_select" ON public.sleep_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "xp_select" ON public.xp_transactions FOR SELECT TO authenticated USING (true);

-- Tracker INSERT: own rows only + not held
CREATE POLICY "workouts_insert" ON public.workouts FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "meals_insert" ON public.meals FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "meal_favorites_insert" ON public.meal_favorites FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "water_insert" ON public.water_logs FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "weight_insert" ON public.weight_logs FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "mood_insert" ON public.mood_logs FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "sleep_insert" ON public.sleep_logs FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- Tracker UPDATE: own rows only + not held (for UPSERT patterns — meals, water, mood, sleep, weight)
CREATE POLICY "meals_update" ON public.meals FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "water_update" ON public.water_logs FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "weight_update" ON public.weight_logs FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "mood_update" ON public.mood_logs FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

CREATE POLICY "sleep_update" ON public.sleep_logs FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- meal_favorites: user can update their own (for use_count increment)
CREATE POLICY "meal_favorites_update" ON public.meal_favorites FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- meal_favorites: user can delete their own
CREATE POLICY "meal_favorites_delete" ON public.meal_favorites FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- xp_transactions: NO direct INSERT (all XP goes through award_xp functions which are SECURITY DEFINER)
CREATE POLICY "xp_insert_deny" ON public.xp_transactions FOR INSERT TO authenticated
  WITH CHECK (false);

-- Workouts: no UPDATE (INSERT-only, each workout is a separate row)
-- Workouts: no direct DELETE (use delete_own_workout RPC)
-- Weight/mood/sleep: no DELETE for regular users

-- ============================================================
-- delete_own_workout — same-day undo with atomic XP reversal
-- ============================================================

CREATE OR REPLACE FUNCTION public.delete_own_workout(p_workout_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  workout RECORD;
  today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  reversed_xp int;
BEGIN
  -- Fetch and verify ownership + same-day
  SELECT * INTO workout FROM public.workouts
  WHERE id = p_workout_id AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workout not found or not yours';
  END IF;

  IF workout.logged_date != today_ist THEN
    RAISE EXCEPTION 'Can only delete today''s workouts';
  END IF;

  -- Look up XP that was awarded for this workout
  SELECT amount INTO reversed_xp FROM public.xp_transactions
  WHERE source = 'workout' AND source_id = p_workout_id AND user_id = auth.uid();

  -- Reverse XP if it was awarded
  IF reversed_xp IS NOT NULL AND reversed_xp > 0 THEN
    PERFORM private.award_xp_internal(auth.uid(), -reversed_xp, 'workout', p_workout_id, 'Deleted workout reversal');
  END IF;

  -- Delete the workout row
  DELETE FROM public.workouts WHERE id = p_workout_id;

  -- Delete the feed item (matched by workout_id stored in data jsonb)
  DELETE FROM public.feed_items
  WHERE user_id = auth.uid()
    AND type = 'workout'
    AND data->>'workout_id' = p_workout_id::text;
END;
$$;

-- ============================================================
-- GRANTS
-- ============================================================
GRANT EXECUTE ON FUNCTION public.award_xp(int, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_workout(uuid) TO authenticated;
