-- ============================================================
-- FitCrew Phase 3: Streaks, Badges, Levels
-- Tables: badges_earned, personal_bests
-- Functions: compute_streak, process_user_catchup, recover_streak,
--            check_badges trigger, check_personal_bests trigger
-- ============================================================

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE public.badges_earned (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  badge_id text NOT NULL,
  xp_earned int NOT NULL DEFAULT 0,
  earned_at timestamptz DEFAULT now(),
  UNIQUE(user_id, badge_id)
);

CREATE TABLE public.personal_bests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('longest_workout', 'best_week', 'longest_streak', 'most_xp_week', 'clean_eating_record')),
  value numeric NOT NULL,
  previous_value numeric,
  achieved_at timestamptz DEFAULT now(),
  UNIQUE(user_id, type)
);

-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE public.badges_earned ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_bests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "badges_select" ON public.badges_earned FOR SELECT TO authenticated USING (true);
CREATE POLICY "badges_insert_deny" ON public.badges_earned FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY "badges_delete_deny" ON public.badges_earned FOR DELETE TO authenticated USING (false);

CREATE POLICY "pb_select" ON public.personal_bests FOR SELECT TO authenticated USING (true);
CREATE POLICY "pb_insert_deny" ON public.personal_bests FOR INSERT TO authenticated WITH CHECK (false);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_badges_user ON public.badges_earned (user_id);

-- ============================================================
-- HELPER: check if user logged on a given date
-- ============================================================

CREATE OR REPLACE FUNCTION private.user_logged_on_date(p_user_id uuid, p_date date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.workouts WHERE user_id = p_user_id AND logged_date = p_date
    UNION ALL
    SELECT 1 FROM public.meals WHERE user_id = p_user_id AND logged_date = p_date
    UNION ALL
    SELECT 1 FROM public.water_logs WHERE user_id = p_user_id AND logged_date = p_date
    UNION ALL
    SELECT 1 FROM public.weight_logs WHERE user_id = p_user_id AND logged_date = p_date
    UNION ALL
    SELECT 1 FROM public.mood_logs WHERE user_id = p_user_id AND logged_date = p_date
    UNION ALL
    SELECT 1 FROM public.sleep_logs WHERE user_id = p_user_id AND logged_date = p_date
  );
$$;

-- ============================================================
-- compute_streak(user_id) — READ-ONLY computation
-- Returns real-time streak state without writing to profile
-- Called by leaderboard/squad/profiles to show accurate streaks
-- ============================================================

CREATE OR REPLACE FUNCTION public.compute_streak(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof RECORD;
  today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  check_date date;
  computed_streak int;
  computed_rest int;
  is_broken boolean := false;
  is_recoverable boolean := false;
  flame text := 'none';
BEGIN
  SELECT * INTO prof FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  -- Check if streak is currently broken
  IF prof.streak_broken_at IS NOT NULL THEN
    IF NOW() - prof.streak_broken_at < interval '24 hours' THEN
      is_broken := true;
      is_recoverable := true;
    ELSE
      is_broken := true;
      is_recoverable := false;
    END IF;

    -- Return preserved streak if broken
    RETURN jsonb_build_object(
      'daily_streak', CASE WHEN is_recoverable THEN prof.daily_streak ELSE 0 END,
      'weekly_streak', prof.weekly_streak,
      'rest_days_remaining', prof.rest_days_remaining,
      'longest_streak', prof.longest_streak,
      'streak_broken', true,
      'recoverable', is_recoverable,
      'flame_tier', 'none'
    );
  END IF;

  -- Simulate catch-up from streak_processed_through to yesterday
  computed_streak := prof.daily_streak;
  computed_rest := prof.rest_days_remaining;
  check_date := COALESCE(prof.streak_processed_through, today_ist - 1) + 1;

  WHILE check_date < today_ist LOOP
    IF private.user_logged_on_date(p_user_id, check_date) THEN
      computed_streak := computed_streak + 1;
    ELSIF computed_rest > 0 AND computed_streak > 0 THEN
      -- Rest days only preserve an EXISTING streak (not create one from 0)
      computed_rest := computed_rest - 1;
      computed_streak := computed_streak + 1;
    ELSE
      -- Would break
      IF computed_streak > 0 THEN
        RETURN jsonb_build_object(
          'daily_streak', computed_streak,
          'weekly_streak', prof.weekly_streak,
          'rest_days_remaining', 0,
          'longest_streak', GREATEST(prof.longest_streak, computed_streak),
          'streak_broken', true,
          'recoverable', false,
          'flame_tier', 'none'
        );
      END IF;
    END IF;
    check_date := check_date + 1;
  END LOOP;

  -- Determine flame tier (matches constants/streaks.js)
  IF computed_streak >= 90 THEN flame := 'purple';
  ELSIF computed_streak >= 30 THEN flame := 'blue';
  ELSIF computed_streak >= 14 THEN flame := 'large';
  ELSIF computed_streak >= 7 THEN flame := 'medium';
  ELSIF computed_streak >= 1 THEN flame := 'small';
  ELSE flame := 'none';
  END IF;

  RETURN jsonb_build_object(
    'daily_streak', computed_streak,
    'weekly_streak', prof.weekly_streak,
    'rest_days_remaining', computed_rest,
    'longest_streak', GREATEST(prof.longest_streak, computed_streak),
    'streak_broken', false,
    'recoverable', false,
    'flame_tier', flame
  );
END;
$$;

-- ============================================================
-- process_user_catchup(user_id) — WRITE-BACK processing
-- Called on app open. Processes each day since last cursor.
-- Single transaction, idempotent.
-- ============================================================

CREATE OR REPLACE FUNCTION public.process_user_catchup(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof RECORD;
  today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  check_date date;
  day_logged boolean;
  streak_milestones int[] := ARRAY[7, 14, 30, 60, 90, 180, 365];
  milestone_xp int[] := ARRAY[50, 75, 150, 200, 300, 500, 1000];
  i int;
  prev_monday date;
  prev_sunday date;
  week_logged_days int;
BEGIN
  -- Auth check: users can only process their own catch-up
  -- (recover_streak also calls this internally, where auth.uid() = the user)
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot process catch-up for another user';
  END IF;

  -- Lock the profile row to prevent concurrent catch-up processing (dual tabs, React StrictMode)
  SELECT * INTO prof FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'User not found'); END IF;

  -- Pre-check: recovery window expiry
  IF prof.streak_broken_at IS NOT NULL THEN
    IF NOW() - prof.streak_broken_at > interval '24 hours' THEN
      -- Recovery expired — reset streak
      UPDATE public.profiles SET
        daily_streak = 0,
        streak_broken_at = null,
        updated_at = now()
      WHERE id = p_user_id;
      -- Re-read profile
      SELECT * INTO prof FROM public.profiles WHERE id = p_user_id;
    ELSE
      -- Still in recovery window — return early
      RETURN jsonb_build_object(
        'status', 'awaiting_recovery',
        'daily_streak', prof.daily_streak,
        'streak_broken_at', prof.streak_broken_at
      );
    END IF;
  END IF;

  -- Day-by-day processing loop
  check_date := COALESCE(prof.streak_processed_through, today_ist - 1) + 1;

  WHILE check_date < today_ist LOOP
    day_logged := private.user_logged_on_date(p_user_id, check_date);

    -- Monday reset check
    IF EXTRACT(DOW FROM check_date) = 1 AND (prof.last_weekly_reset_date IS NULL OR prof.last_weekly_reset_date < check_date) THEN
      prev_monday := check_date - 7;
      prev_sunday := check_date - 1;

      SELECT COUNT(DISTINCT d.logged_date) INTO week_logged_days
      FROM (
        SELECT logged_date FROM public.workouts WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
        UNION
        SELECT logged_date FROM public.meals WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
        UNION
        SELECT logged_date FROM public.water_logs WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
        UNION
        SELECT logged_date FROM public.weight_logs WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
        UNION
        SELECT logged_date FROM public.mood_logs WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
        UNION
        SELECT logged_date FROM public.sleep_logs WHERE user_id = p_user_id AND logged_date BETWEEN prev_monday AND prev_sunday
      ) d;

      IF week_logged_days >= 3 THEN
        prof.weekly_streak := prof.weekly_streak + 1;
        -- Weekly streak XP: min(weekly_streak * 50, 300)
        PERFORM private.award_xp_internal(p_user_id, LEAST(prof.weekly_streak * 50, 300), 'streak', null, 'Weekly streak bonus', (check_date::text || ' 00:00:00')::timestamp AT TIME ZONE 'Asia/Kolkata');
      ELSE
        prof.weekly_streak := 0;
      END IF;

      prof.rest_days_remaining := 2;
      prof.last_weekly_reset_date := check_date;

      -- Save last week's XP for leaderboard movement arrows
      DECLARE
        prev_week_xp bigint;
        prev_week_rank int;
      BEGIN
        -- Sum XP earned during the previous week (Mon-Sun)
        SELECT COALESCE(SUM(amount), 0) INTO prev_week_xp
        FROM public.xp_transactions
        WHERE user_id = p_user_id
          AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN prev_monday AND prev_sunday;

        -- Compute rank among all active users for that week
        SELECT COUNT(*) + 1 INTO prev_week_rank
        FROM (
          SELECT xt.user_id, SUM(xt.amount) AS wxp
          FROM public.xp_transactions xt
          JOIN public.profiles pr ON pr.id = xt.user_id AND pr.is_held = false
          WHERE (xt.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN prev_monday AND prev_sunday
          GROUP BY xt.user_id
          HAVING SUM(xt.amount) > prev_week_xp
        ) better;

        prof.last_week_xp := prev_week_xp;
        prof.last_week_rank := prev_week_rank;
      END;

      UPDATE public.profiles SET
        weekly_streak = prof.weekly_streak,
        rest_days_remaining = prof.rest_days_remaining,
        last_weekly_reset_date = prof.last_weekly_reset_date,
        last_week_xp = prof.last_week_xp,
        last_week_rank = prof.last_week_rank,
        updated_at = now()
      WHERE id = p_user_id;
    END IF;

    -- Process the day
    IF day_logged THEN
      prof.daily_streak := prof.daily_streak + 1;

      -- Award streak XP (backdated)
      PERFORM private.award_xp_internal(
        p_user_id,
        LEAST(prof.daily_streak * 10, 200),
        'streak', null,
        'Day ' || prof.daily_streak || ' streak',
        (check_date::text || ' 00:00:00')::timestamp AT TIME ZONE 'Asia/Kolkata'
      );

    ELSIF prof.rest_days_remaining > 0 AND prof.daily_streak > 0 THEN
      -- Rest days only preserve an EXISTING streak (not create one from 0)
      prof.rest_days_remaining := prof.rest_days_remaining - 1;
      prof.daily_streak := prof.daily_streak + 1;

      -- Rest days still earn streak XP
      PERFORM private.award_xp_internal(
        p_user_id,
        LEAST(prof.daily_streak * 10, 200),
        'streak', null,
        'Day ' || prof.daily_streak || ' streak (rest day)',
        (check_date::text || ' 00:00:00')::timestamp AT TIME ZONE 'Asia/Kolkata'
      );

    ELSE
      -- Not logged, no rest days
      IF prof.streak_just_recovered THEN
        -- Recovery absorbs ONE gap day, then clears
        prof.streak_just_recovered := false;
        prof.streak_processed_through := check_date;
        check_date := check_date + 1;
        CONTINUE;
      ELSIF prof.daily_streak > 0 THEN
        -- Break the streak
        UPDATE public.profiles SET
          streak_broken_at = ((check_date + 1)::text || ' 00:00:00')::timestamp AT TIME ZONE 'Asia/Kolkata',
          streak_processed_through = check_date,
          daily_streak = prof.daily_streak,
          rest_days_remaining = prof.rest_days_remaining,
          updated_at = now()
        WHERE id = p_user_id;
        -- Stop processing
        RETURN jsonb_build_object(
          'status', 'streak_broken',
          'daily_streak', prof.daily_streak,
          'break_date', check_date
        );
      ELSE
        -- daily_streak = 0, nothing to break, advance cursor
        prof.streak_processed_through := check_date;
        check_date := check_date + 1;
        CONTINUE;
      END IF;
    END IF;

    -- Update longest streak
    IF prof.daily_streak > prof.longest_streak THEN
      prof.longest_streak := prof.daily_streak;
    END IF;

    -- Check streak milestones
    FOR i IN 1..array_length(streak_milestones, 1) LOOP
      IF prof.daily_streak = streak_milestones[i] THEN
        PERFORM private.award_xp_internal(
          p_user_id,
          milestone_xp[i],
          'streak', null,
          streak_milestones[i] || '-day streak milestone',
          (check_date::text || ' 00:00:00')::timestamp AT TIME ZONE 'Asia/Kolkata'
        );
      END IF;
    END LOOP;

    -- Advance cursor
    prof.streak_processed_through := check_date;
    check_date := check_date + 1;
  END LOOP;

  -- Clear recovery flag after processing
  IF prof.streak_just_recovered THEN
    prof.streak_just_recovered := false;
  END IF;

  -- Write back all changes
  UPDATE public.profiles SET
    daily_streak = prof.daily_streak,
    weekly_streak = prof.weekly_streak,
    longest_streak = prof.longest_streak,
    rest_days_remaining = prof.rest_days_remaining,
    streak_processed_through = prof.streak_processed_through,
    streak_just_recovered = prof.streak_just_recovered,
    updated_at = now()
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'status', 'ok',
    'daily_streak', prof.daily_streak,
    'weekly_streak', prof.weekly_streak,
    'longest_streak', prof.longest_streak,
    'rest_days_remaining', prof.rest_days_remaining
  );
END;
$$;

-- ============================================================
-- recover_streak(user_id) — costs 100 XP
-- ============================================================

CREATE OR REPLACE FUNCTION public.recover_streak(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof RECORD;
BEGIN
  -- Auth check: can only recover your own streak
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Can only recover your own streak';
  END IF;

  -- Lock profile row to prevent double recovery (concurrent tabs)
  SELECT * INTO prof FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'User not found'); END IF;

  -- Validate
  IF prof.is_held THEN
    RAISE EXCEPTION 'Cannot recover streak while on hold';
  END IF;

  IF prof.streak_broken_at IS NULL THEN
    RAISE EXCEPTION 'No broken streak to recover';
  END IF;

  IF NOW() - prof.streak_broken_at >= interval '24 hours' THEN
    RAISE EXCEPTION 'Recovery window has expired';
  END IF;

  IF prof.total_xp < 100 THEN
    RAISE EXCEPTION 'Not enough XP (need 100, have %)', prof.total_xp;
  END IF;

  -- Deduct 100 XP
  PERFORM private.award_xp_internal(p_user_id, -100, 'streak_recovery', null, 'Streak recovery cost');

  -- Clear break, set recovery flag
  UPDATE public.profiles SET
    streak_broken_at = null,
    streak_just_recovered = true,
    updated_at = now()
  WHERE id = p_user_id;

  -- Continue catch-up processing
  RETURN public.process_user_catchup(p_user_id);
END;
$$;

-- ============================================================
-- check_badges() — trigger on tracker tables
-- Evaluates badge criteria after each log
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_badges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  workout_count int;
  meal_count int;
  water_count int;
  sleep_count int;
  total_count int;
  active_count int;
  all_logged_today boolean;
  today_ist date;
  consecutive_perfect int;
  check_d date;
  day_perfect boolean;
  member_id uuid;
BEGIN
  today_ist := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;

  -- Badge definitions with criteria checks
  -- Each trigger only checks badges relevant to its table

  IF TG_TABLE_NAME = 'workouts' THEN
    SELECT COUNT(*) INTO workout_count FROM public.workouts WHERE user_id = NEW.user_id;

    -- First Steps: Log 1 workout (+25 XP)
    IF workout_count = 1 THEN
      PERFORM private.award_badge(NEW.user_id, 'first_steps', 25);
    END IF;

    -- Fifty Strong: Log 50 workouts (+75 XP)
    IF workout_count >= 50 THEN
      PERFORM private.award_badge(NEW.user_id, 'fifty_strong', 75);
    END IF;

    -- 200 Club: Log 200 workouts (+150 XP)
    IF workout_count >= 200 THEN
      PERFORM private.award_badge(NEW.user_id, '200_club', 150);
    END IF;

    -- 500 Club: Log 500 workouts (+300 XP)
    IF workout_count >= 500 THEN
      PERFORM private.award_badge(NEW.user_id, '500_club', 300);
    END IF;

    -- Variety Pack: Log 5 different workout types (+50 XP)
    DECLARE
      type_count int;
    BEGIN
      SELECT COUNT(DISTINCT type) INTO type_count FROM public.workouts WHERE user_id = NEW.user_id;
      IF type_count >= 5 THEN
        PERFORM private.award_badge(NEW.user_id, 'variety_pack', 50);
      END IF;
      -- All-Rounder: 9 different types (+100 XP)
      IF type_count >= 9 THEN
        PERFORM private.award_badge(NEW.user_id, 'all_rounder', 100);
      END IF;
    END;

  ELSIF TG_TABLE_NAME = 'meals' THEN
    -- Full Plate: Log all 4 meals in one day (+25 XP)
    SELECT COUNT(*) INTO meal_count
    FROM public.meals WHERE user_id = NEW.user_id AND logged_date = NEW.logged_date;
    IF meal_count = 4 THEN
      PERFORM private.award_badge(NEW.user_id, 'full_plate', 25);
    END IF;

    -- Clean Streak: 7 CONSECUTIVE all-clean days (+50 XP)
    -- Clean Machine: 30 CONSECUTIVE all-clean days (+150 XP)
    DECLARE
      max_consecutive int;
    BEGIN
      SELECT COALESCE(MAX(run_length), 0) INTO max_consecutive
      FROM (
        SELECT COUNT(*) AS run_length
        FROM (
          SELECT logged_date,
                 logged_date - (ROW_NUMBER() OVER (ORDER BY logged_date))::int AS grp
          FROM (
            SELECT logged_date
            FROM public.meals
            WHERE user_id = NEW.user_id
            GROUP BY logged_date
            HAVING bool_and(is_clean)
          ) clean_days
        ) grouped
        GROUP BY grp
      ) runs;

      IF max_consecutive >= 7 THEN
        PERFORM private.award_badge(NEW.user_id, 'clean_streak', 50);
      END IF;
      IF max_consecutive >= 30 THEN
        PERFORM private.award_badge(NEW.user_id, 'clean_machine', 150);
      END IF;
    END;

  ELSIF TG_TABLE_NAME = 'water_logs' THEN
    -- Hydrated: Hit water goal for the first time (+25 XP)
    IF NEW.goal_reached THEN
      SELECT COUNT(*) INTO water_count FROM public.water_logs WHERE user_id = NEW.user_id AND goal_reached = true;
      IF water_count = 1 THEN
        PERFORM private.award_badge(NEW.user_id, 'hydrated', 25);
      END IF;

      -- Hydration Hero: Hit water goal on 14 different days (+75 XP)
      IF water_count >= 14 THEN
        PERFORM private.award_badge(NEW.user_id, 'hydration_hero', 75);
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'sleep_logs' THEN
    -- Sleep Scientist: Log sleep for 21 days total (+50 XP)
    SELECT COUNT(*) INTO sleep_count FROM public.sleep_logs WHERE user_id = NEW.user_id;
    IF sleep_count >= 21 THEN
      PERFORM private.award_badge(NEW.user_id, 'sleep_scientist', 50);
    END IF;
  END IF;

  -- Mood: Check-in badge (3 mood logs) — triggered when mood_logs fires this trigger
  IF TG_TABLE_NAME = 'mood_logs' THEN
    DECLARE
      mood_count int;
    BEGIN
      SELECT COUNT(*) INTO mood_count FROM public.mood_logs WHERE user_id = NEW.user_id;
      IF mood_count >= 3 THEN
        PERFORM private.award_badge(NEW.user_id, 'check_in', 25);
      END IF;
    END;
  END IF;

  -- Early Bird: Log before 7 AM IST on 10 different days (+75 XP)
  -- Checks all tracker tables — any morning log counts
  DECLARE
    early_days int;
  BEGIN
    SELECT COUNT(DISTINCT d) INTO early_days
    FROM (
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d FROM public.workouts WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.meals WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.water_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.mood_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.sleep_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.weight_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) < 7
    ) early_logs;

    IF early_days >= 10 THEN
      PERFORM private.award_badge(NEW.user_id, 'early_bird', 75);
    END IF;
  END;

  -- Perfect Day: Log all 5 daily trackers today (+100 XP)
  -- Check on every tracker insert — any one could be the completing action
  SELECT (
    EXISTS (SELECT 1 FROM public.workouts WHERE user_id = NEW.user_id AND logged_date = today_ist) AND
    EXISTS (SELECT 1 FROM public.meals WHERE user_id = NEW.user_id AND logged_date = today_ist) AND
    EXISTS (SELECT 1 FROM public.water_logs WHERE user_id = NEW.user_id AND logged_date = today_ist) AND
    EXISTS (SELECT 1 FROM public.mood_logs WHERE user_id = NEW.user_id AND logged_date = today_ist) AND
    EXISTS (SELECT 1 FROM public.sleep_logs WHERE user_id = NEW.user_id AND logged_date = today_ist)
  ) INTO all_logged_today;

  IF all_logged_today THEN
    PERFORM private.award_badge(NEW.user_id, 'perfect_day', 100);
  END IF;

  -- Perfect Week: Log all 5 daily trackers every day for 7 straight days (+200 XP)
  IF all_logged_today THEN
    consecutive_perfect := 0;
    check_d := today_ist;
    WHILE check_d >= today_ist - 6 LOOP
      SELECT (
        EXISTS (SELECT 1 FROM public.workouts WHERE user_id = NEW.user_id AND logged_date = check_d) AND
        EXISTS (SELECT 1 FROM public.meals WHERE user_id = NEW.user_id AND logged_date = check_d) AND
        EXISTS (SELECT 1 FROM public.water_logs WHERE user_id = NEW.user_id AND logged_date = check_d) AND
        EXISTS (SELECT 1 FROM public.mood_logs WHERE user_id = NEW.user_id AND logged_date = check_d) AND
        EXISTS (SELECT 1 FROM public.sleep_logs WHERE user_id = NEW.user_id AND logged_date = check_d)
      ) INTO day_perfect;

      IF day_perfect THEN
        consecutive_perfect := consecutive_perfect + 1;
      ELSE
        EXIT; -- break the loop, not consecutive
      END IF;
      check_d := check_d - 1;
    END LOOP;

    IF consecutive_perfect >= 7 THEN
      PERFORM private.award_badge(NEW.user_id, 'perfect_week', 200);
    END IF;
  END IF;

  -- Night & Day (hidden): Early Bird badge + log after 10 PM on 10 different days (+200 XP)
  IF EXISTS (SELECT 1 FROM public.badges_earned WHERE user_id = NEW.user_id AND badge_id = 'early_bird') THEN
    DECLARE
      late_night_days int;
    BEGIN
      SELECT COUNT(DISTINCT d) INTO late_night_days
      FROM (
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS d FROM public.workouts WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
        UNION
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.meals WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
        UNION
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.water_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
        UNION
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.mood_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
        UNION
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.sleep_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
        UNION
        SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date FROM public.weight_logs WHERE user_id = NEW.user_id AND EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata')) >= 22
      ) late_logs;

      IF late_night_days >= 10 THEN
        PERFORM private.award_badge(NEW.user_id, 'night_and_day', 200);
      END IF;
    END;
  END IF;

  -- Group badge: Full House — all active members logged today
  SELECT COUNT(*) INTO active_count FROM public.profiles WHERE is_held = false;
  IF active_count > 0 THEN
    SELECT COUNT(*) INTO total_count
    FROM public.profiles
    WHERE is_held = false
      AND streak_last_logged_date = today_ist;

    IF total_count = active_count THEN
      FOR member_id IN SELECT id FROM public.profiles WHERE is_held = false LOOP
        PERFORM private.award_badge(member_id, 'full_house', 50);
      END LOOP;
    END IF;
  END IF;

  -- Group badge: Squad Streak — all active members hold 7+ day streak
  IF active_count > 0 THEN
    SELECT COUNT(*) INTO total_count
    FROM public.profiles
    WHERE is_held = false AND daily_streak >= 7;

    IF total_count = active_count THEN
      FOR member_id IN SELECT id FROM public.profiles WHERE is_held = false LOOP
        PERFORM private.award_badge(member_id, 'squad_streak', 100);
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Helper: award a badge (idempotent)
CREATE OR REPLACE FUNCTION private.award_badge(p_user_id uuid, p_badge_id text, p_xp int)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert badge (skip if already earned)
  INSERT INTO public.badges_earned (user_id, badge_id, xp_earned, earned_at)
  VALUES (p_user_id, p_badge_id, p_xp, now())
  ON CONFLICT (user_id, badge_id) DO NOTHING;

  -- Only award XP if badge was newly inserted
  IF FOUND THEN
    PERFORM private.award_xp_internal(p_user_id, p_xp, 'badge', null, 'Badge: ' || p_badge_id);
  END IF;
END;
$$;

-- Attach check_badges trigger to tracker tables
-- Named trg_z_* so they fire AFTER trg_update_logged_date_* (alphabetical ordering)
CREATE TRIGGER trg_z_check_badges_workouts
  AFTER INSERT OR UPDATE ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

CREATE TRIGGER trg_z_check_badges_meals
  AFTER INSERT OR UPDATE ON public.meals
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

CREATE TRIGGER trg_z_check_badges_water
  AFTER INSERT OR UPDATE ON public.water_logs
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

CREATE TRIGGER trg_z_check_badges_sleep
  AFTER INSERT OR UPDATE ON public.sleep_logs
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

CREATE TRIGGER trg_z_check_badges_weight
  AFTER INSERT OR UPDATE ON public.weight_logs
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

CREATE TRIGGER trg_z_check_badges_mood
  AFTER INSERT OR UPDATE ON public.mood_logs
  FOR EACH ROW EXECUTE FUNCTION public.check_badges();

-- ============================================================
-- check_personal_bests() — trigger on workouts
-- First-week suppression: skips if account < 7 days old
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_personal_bests()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof RECORD;
  current_best numeric;
BEGIN
  SELECT * INTO prof FROM public.profiles WHERE id = NEW.user_id;

  -- First-week suppression
  IF NOW() - prof.created_at < interval '7 days' THEN
    RETURN NEW;
  END IF;

  -- Longest workout
  IF TG_TABLE_NAME = 'workouts' THEN
    SELECT value INTO current_best FROM public.personal_bests
    WHERE user_id = NEW.user_id AND type = 'longest_workout';

    IF current_best IS NULL OR NEW.duration_minutes > current_best THEN
      INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
      VALUES (NEW.user_id, 'longest_workout', NEW.duration_minutes, current_best, now())
      ON CONFLICT (user_id, type)
      DO UPDATE SET value = NEW.duration_minutes, previous_value = public.personal_bests.value, achieved_at = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_pb_workouts
  AFTER INSERT ON public.workouts
  FOR EACH ROW EXECUTE FUNCTION public.check_personal_bests();

CREATE TRIGGER trg_check_pb_meals
  AFTER INSERT OR UPDATE ON public.meals
  FOR EACH ROW EXECUTE FUNCTION public.check_personal_bests();

-- ============================================================
-- Weekly recap dedup index (for Phase 6)
-- Creating now to avoid migration ordering issues
-- ============================================================

-- This index will be used when feed_items table exists (Phase 4)
-- CREATE UNIQUE INDEX idx_weekly_recap_unique ON feed_items (user_id, (data->>'week_start')) WHERE type = 'weekly_recap';

-- ============================================================
-- GRANTS
-- ============================================================
GRANT EXECUTE ON FUNCTION public.compute_streak(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.process_user_catchup(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.recover_streak(uuid) TO authenticated;
