-- ============================================================
-- FitCrew Phase 4: Social — Feed, Reactions, Comments, Nudges
-- Tables: feed_items, reactions, comments, nudges
-- Triggers: check_social_badges
-- ============================================================

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE public.feed_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN (
    'workout', 'personal_best', 'badge', 'streak_milestone',
    'level_up', 'challenge_complete', 'weekly_recap',
    'streak_recovery', 'challenge_created', 'challenge_joined', 'challenge_winner'
  )),
  data jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_item_id uuid NOT NULL REFERENCES public.feed_items ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('fire', 'clap', 'flex', 'heart')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(feed_item_id, user_id, type)
);

CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_item_id uuid NOT NULL REFERENCES public.feed_items ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  text text NOT NULL CHECK (char_length(text) <= 140),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.nudges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  to_user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(message) <= 200),
  seen boolean DEFAULT false,
  nudge_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(from_user_id, to_user_id, nudge_date)
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_feed_created ON public.feed_items (created_at DESC);
CREATE INDEX idx_feed_user ON public.feed_items (user_id, created_at DESC);
CREATE INDEX idx_reactions_feed_item ON public.reactions (feed_item_id);
CREATE INDEX idx_comments_feed_item ON public.comments (feed_item_id);
CREATE INDEX idx_nudges_to_seen ON public.nudges (to_user_id, seen);

-- Weekly recap dedup index
CREATE UNIQUE INDEX idx_weekly_recap_unique ON public.feed_items (
  user_id, ((data->>'week_start')::text)
) WHERE type = 'weekly_recap';

-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE public.feed_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nudges ENABLE ROW LEVEL SECURITY;

-- feed_items: all authenticated can read
CREATE POLICY "feed_select" ON public.feed_items
  FOR SELECT TO authenticated USING (true);

-- feed_items: authenticated can insert own items (not held)
CREATE POLICY "feed_insert" ON public.feed_items
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- reactions: all authenticated can read
CREATE POLICY "reactions_select" ON public.reactions
  FOR SELECT TO authenticated USING (true);

-- reactions: authenticated can insert own (not held)
CREATE POLICY "reactions_insert" ON public.reactions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- reactions: authenticated can delete own (toggle off)
CREATE POLICY "reactions_delete" ON public.reactions
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- comments: all authenticated can read
CREATE POLICY "comments_select" ON public.comments
  FOR SELECT TO authenticated USING (true);

-- comments: authenticated can insert own (not held)
CREATE POLICY "comments_insert" ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- nudges: all authenticated can read (for squad nudge status)
CREATE POLICY "nudges_select" ON public.nudges
  FOR SELECT TO authenticated USING (true);

-- nudges: sender can insert (not held)
CREATE POLICY "nudges_insert" ON public.nudges
  FOR INSERT TO authenticated
  WITH CHECK (
    from_user_id = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- nudges: recipient can update seen
CREATE POLICY "nudges_update" ON public.nudges
  FOR UPDATE TO authenticated
  USING (to_user_id = auth.uid())
  WITH CHECK (to_user_id = auth.uid());

-- ============================================================
-- TRIGGER: check_social_badges
-- Fires on reactions INSERT and nudges INSERT
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_social_badges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_count int;
BEGIN
  IF TG_TABLE_NAME = 'reactions' THEN
    -- Cheerleader: Give 30 reactions (+50 XP)
    SELECT COUNT(*) INTO total_count FROM public.reactions WHERE user_id = NEW.user_id;
    IF total_count >= 30 THEN
      PERFORM private.award_badge(NEW.user_id, 'cheerleader', 50);
    END IF;

  ELSIF TG_TABLE_NAME = 'nudges' THEN
    -- Motivator: Send 10 nudges (+75 XP)
    SELECT COUNT(*) INTO total_count FROM public.nudges WHERE from_user_id = NEW.from_user_id;
    IF total_count >= 10 THEN
      PERFORM private.award_badge(NEW.from_user_id, 'motivator', 75);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_social_badges_reactions
  AFTER INSERT ON public.reactions
  FOR EACH ROW EXECUTE FUNCTION public.check_social_badges();

CREATE TRIGGER trg_check_social_badges_nudges
  AFTER INSERT ON public.nudges
  FOR EACH ROW EXECUTE FUNCTION public.check_social_badges();

-- ============================================================
-- PATCH: Now that feed_items exists, update functions from Phase 3
-- to post feed items for badges and streak milestones.
-- ============================================================

-- award_badge: add feed_items insert after badge award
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

  -- Only award XP and post to feed if badge was newly inserted
  IF FOUND THEN
    PERFORM private.award_xp_internal(p_user_id, p_xp, 'badge', null, 'Badge: ' || p_badge_id);

    INSERT INTO public.feed_items (user_id, type, data)
    VALUES (p_user_id, 'badge', jsonb_build_object('badge_id', p_badge_id, 'xp', p_xp));
  END IF;
END;
$$;

-- process_user_catchup: exact 003 version + feed_items insert for streak milestones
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
  initial_longest_streak int;
BEGIN
  -- Auth check: users can only process their own catch-up
  -- (recover_streak also calls this internally, where auth.uid() = the user)
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Cannot process catch-up for another user';
  END IF;

  -- Lock the profile row to prevent concurrent catch-up processing (dual tabs, React StrictMode)
  SELECT * INTO prof FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'User not found'); END IF;

  initial_longest_streak := prof.longest_streak;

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

        -- most_xp_week PB (first-week suppression)
        IF NOW() - prof.created_at >= interval '7 days' AND prev_week_xp > 0 THEN
          DECLARE
            current_xp_pb numeric;
          BEGIN
            SELECT value INTO current_xp_pb FROM public.personal_bests
            WHERE user_id = p_user_id AND type = 'most_xp_week';

            IF current_xp_pb IS NULL OR prev_week_xp > current_xp_pb THEN
              INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
              VALUES (p_user_id, 'most_xp_week', prev_week_xp, current_xp_pb, now())
              ON CONFLICT (user_id, type) DO UPDATE SET
                value = EXCLUDED.value,
                previous_value = public.personal_bests.value,
                achieved_at = now();

              INSERT INTO public.feed_items (user_id, type, data)
              VALUES (p_user_id, 'personal_best', jsonb_build_object(
                'type', 'most_xp_week',
                'value', prev_week_xp,
                'previous', current_xp_pb
              ));
            END IF;
          END;
        END IF;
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

        -- Post streak milestone to feed
        INSERT INTO public.feed_items (user_id, type, data)
        VALUES (p_user_id, 'streak_milestone', jsonb_build_object(
          'streak', prof.daily_streak,
          'milestone_xp', milestone_xp[i]
        ));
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

  -- longest_streak PB (first-week suppression)
  IF prof.longest_streak > initial_longest_streak AND NOW() - prof.created_at >= interval '7 days' THEN
    INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
    VALUES (p_user_id, 'longest_streak', prof.longest_streak, initial_longest_streak, now())
    ON CONFLICT (user_id, type) DO UPDATE SET
      value = EXCLUDED.value,
      previous_value = public.personal_bests.value,
      achieved_at = now();

    INSERT INTO public.feed_items (user_id, type, data)
    VALUES (p_user_id, 'personal_best', jsonb_build_object(
      'type', 'longest_streak',
      'value', prof.longest_streak,
      'previous', initial_longest_streak
    ));
  END IF;

  -- Comeback Kid badge: recover a broken streak, then rebuild to 14+ days
  -- Scoped to current streak: recovery must have happened within the last daily_streak days
  IF prof.daily_streak >= 14 THEN
    IF EXISTS (
      SELECT 1 FROM public.xp_transactions
      WHERE user_id = p_user_id AND source = 'streak_recovery'
        AND created_at >= NOW() - (prof.daily_streak || ' days')::interval
    ) THEN
      PERFORM private.award_badge(p_user_id, 'comeback_kid', 100);
    END IF;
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
-- PATCH: check_personal_bests — add best_week, clean_eating_record + feed items
-- Original in 003 only handles longest_workout and has no feed_items access.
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

  -- Longest workout (on workout insert)
  IF TG_TABLE_NAME = 'workouts' THEN
    SELECT value INTO current_best FROM public.personal_bests
    WHERE user_id = NEW.user_id AND type = 'longest_workout';

    IF current_best IS NULL OR NEW.duration_minutes > current_best THEN
      INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
      VALUES (NEW.user_id, 'longest_workout', NEW.duration_minutes, current_best, now())
      ON CONFLICT (user_id, type)
      DO UPDATE SET value = NEW.duration_minutes, previous_value = public.personal_bests.value, achieved_at = now();

      INSERT INTO public.feed_items (user_id, type, data)
      VALUES (NEW.user_id, 'personal_best', jsonb_build_object(
        'type', 'longest_workout',
        'value', NEW.duration_minutes,
        'previous', current_best
      ));
    END IF;

    -- Best week: most workouts in an IST week (Mon-Sun)
    DECLARE
      week_start date;
      week_workouts int;
      best_week_pb numeric;
    BEGIN
      week_start := NEW.logged_date - ((EXTRACT(ISODOW FROM NEW.logged_date) - 1)::int);

      SELECT COUNT(*) INTO week_workouts FROM public.workouts
      WHERE user_id = NEW.user_id AND logged_date BETWEEN week_start AND week_start + 6;

      SELECT value INTO best_week_pb FROM public.personal_bests
      WHERE user_id = NEW.user_id AND type = 'best_week';

      IF best_week_pb IS NULL OR week_workouts > best_week_pb THEN
        INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
        VALUES (NEW.user_id, 'best_week', week_workouts, best_week_pb, now())
        ON CONFLICT (user_id, type)
        DO UPDATE SET value = EXCLUDED.value, previous_value = public.personal_bests.value, achieved_at = now();

        INSERT INTO public.feed_items (user_id, type, data)
        VALUES (NEW.user_id, 'personal_best', jsonb_build_object(
          'type', 'best_week',
          'value', week_workouts,
          'previous', best_week_pb
        ));
      END IF;
    END;
  END IF;

  -- Clean eating record: longest consecutive run of all-clean days (on meal insert/update)
  IF TG_TABLE_NAME = 'meals' THEN
    DECLARE
      max_consecutive numeric;
      clean_pb numeric;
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

      SELECT value INTO clean_pb FROM public.personal_bests
      WHERE user_id = NEW.user_id AND type = 'clean_eating_record';

      IF max_consecutive > 0 AND (clean_pb IS NULL OR max_consecutive > clean_pb) THEN
        INSERT INTO public.personal_bests (user_id, type, value, previous_value, achieved_at)
        VALUES (NEW.user_id, 'clean_eating_record', max_consecutive, clean_pb, now())
        ON CONFLICT (user_id, type)
        DO UPDATE SET value = EXCLUDED.value, previous_value = public.personal_bests.value, achieved_at = now();

        INSERT INTO public.feed_items (user_id, type, data)
        VALUES (NEW.user_id, 'personal_best', jsonb_build_object(
          'type', 'clean_eating_record',
          'value', max_consecutive,
          'previous', clean_pb
        ));
      END IF;
    END;
  END IF;

  RETURN NEW;
END;
$$;

-- ============================================================
-- PATCH: award_xp_internal — post level-up feed items
-- Original in 002 has no feed_items access. This version adds
-- level change detection and feed posting.
-- ============================================================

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
  old_level int;
BEGIN
  -- Insert XP transaction
  INSERT INTO public.xp_transactions (user_id, amount, source, source_id, description, created_at)
  VALUES (p_user_id, p_amount, p_source, p_source_id, p_description, COALESCE(p_override_created_at, now()));

  -- Update profile total_xp, capture current level
  UPDATE public.profiles
  SET total_xp = GREATEST(total_xp + p_amount, 0),
      updated_at = now()
  WHERE id = p_user_id
  RETURNING total_xp, level INTO new_total, old_level;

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

  IF new_level != old_level THEN
    UPDATE public.profiles SET level = new_level WHERE id = p_user_id;

    IF new_level > old_level THEN
      INSERT INTO public.feed_items (user_id, type, data)
      VALUES (p_user_id, 'level_up', jsonb_build_object(
        'old_level', old_level, 'new_level', new_level
      ));
    END IF;
  END IF;

  -- XP Hoarder badge: earn 50,000 total XP (+200 XP)
  IF new_total >= 50000 THEN
    PERFORM private.award_badge(p_user_id, 'xp_hoarder', 200);
  END IF;
END;
$$;

-- ============================================================
-- PATCH: recover_streak — post streak_recovery feed item
-- Original in 003 has no feed_items access.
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
  IF p_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Can only recover your own streak';
  END IF;

  SELECT * INTO prof FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'User not found'); END IF;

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

  -- Post streak recovery to feed
  INSERT INTO public.feed_items (user_id, type, data)
  VALUES (p_user_id, 'streak_recovery', jsonb_build_object(
    'streak_count', prof.daily_streak
  ));

  -- Continue catch-up processing
  RETURN public.process_user_catchup(p_user_id);
END;
$$;

-- ============================================================
-- REALTIME
-- ============================================================

ALTER PUBLICATION supabase_realtime ADD TABLE
  public.feed_items,
  public.reactions,
  public.comments,
  public.nudges,
  public.profiles;
