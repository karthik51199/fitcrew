-- ============================================================
-- FitCrew Phase 5: Leaderboard + Challenges
-- Tables: challenges, challenge_participants
-- Functions: finalize_challenge
-- ============================================================

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE public.challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid REFERENCES public.profiles ON DELETE SET NULL,
  title text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('competitive', 'team', 'head_to_head')),
  template text NOT NULL CHECK (template IN ('workout_warrior', 'clean_eating', 'morning_crew', 'hydration', 'sleep', 'xp_race', 'custom')),
  description text,
  target_value int,
  metric text NOT NULL CHECK (metric IN ('workouts', 'clean_meals', 'morning_logs', 'water_goals', 'sleep_hours', 'xp', 'custom')),
  xp_reward int NOT NULL CHECK (xp_reward BETWEEN 100 AND 500),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  opponent_id uuid REFERENCES public.profiles ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  CHECK (end_date > start_date),
  CHECK (mode != 'team' OR target_value IS NOT NULL),
  CHECK (mode != 'head_to_head' OR opponent_id IS NOT NULL)
);

CREATE TABLE public.challenge_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles ON DELETE CASCADE,
  progress numeric DEFAULT 0,
  target_met boolean DEFAULT false,
  xp_earned int DEFAULT 0,
  joined_at timestamptz DEFAULT now(),
  UNIQUE(challenge_id, user_id)
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_challenges_status ON public.challenges (status, end_date);
CREATE INDEX idx_challenge_participants_user ON public.challenge_participants (user_id);

-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;

-- challenges: all authenticated can read
CREATE POLICY "challenges_select" ON public.challenges
  FOR SELECT TO authenticated USING (true);

-- challenges: authenticated can create (not held)
CREATE POLICY "challenges_insert" ON public.challenges
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
  );

-- challenges: only admins can update (cancel). Creator cannot modify after creation.
-- finalize_challenge uses SECURITY DEFINER so bypasses RLS.
CREATE POLICY "challenges_update" ON public.challenges
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- challenge_participants: all authenticated can read
CREATE POLICY "cp_select" ON public.challenge_participants
  FOR SELECT TO authenticated USING (true);

-- challenge_participants: self-join (not held), OR challenge creator can add non-held users
CREATE POLICY "cp_insert" ON public.challenge_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    -- Self-join
    (
      user_id = auth.uid()
      AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
    )
    OR
    -- Creator auto-join: challenge creator can add other non-held users
    (
      EXISTS (SELECT 1 FROM public.challenges WHERE id = challenge_id AND created_by = auth.uid())
      AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_held = true)
      AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = user_id AND is_held = true)
    )
  );

-- challenge_participants: own row can be updated (progress, target_met)
-- Note: client-side challengeProgress.js updates progress from actual tracker data.
-- finalize_challenge recomputes target_met at finalization for team mode.
-- For a friend group of 5-7 users, direct progress manipulation is a trust boundary.
CREATE POLICY "cp_update" ON public.challenge_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================
-- finalize_challenge(challenge_id) — called on-read when expired
-- Uses SELECT FOR UPDATE to prevent race conditions
-- ============================================================

CREATE OR REPLACE FUNCTION public.finalize_challenge(p_challenge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ch RECORD;
  winner_id uuid;
  winner_progress numeric;
  participant RECORD;
  team_met int;
  team_total int;
  team_pct numeric;
  today_ist date := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  -- Lock the challenge row to prevent concurrent finalization
  SELECT * INTO ch FROM public.challenges WHERE id = p_challenge_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Challenge not found');
  END IF;

  -- Only finalize active challenges past end date
  IF ch.status != 'active' THEN
    RETURN jsonb_build_object('status', ch.status);
  END IF;

  IF ch.end_date >= today_ist THEN
    RETURN jsonb_build_object('status', 'active', 'message', 'Not yet ended');
  END IF;

  IF ch.mode = 'competitive' OR ch.mode = 'head_to_head' THEN
    -- H2H: require at least 2 active participants; otherwise cancel
    IF ch.mode = 'head_to_head' THEN
      DECLARE
        h2h_active int;
      BEGIN
        SELECT COUNT(*) INTO h2h_active
        FROM public.challenge_participants cp
        JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
        WHERE cp.challenge_id = p_challenge_id;

        IF h2h_active < 2 THEN
          FOR participant IN
            SELECT cp.* FROM public.challenge_participants cp
            JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
            WHERE cp.challenge_id = p_challenge_id
          LOOP
            PERFORM private.award_xp_internal(participant.user_id, GREATEST(ch.xp_reward / 4, 25), 'challenge', ch.id, 'H2H cancelled (opponent left): ' || ch.title);
            UPDATE public.challenge_participants SET xp_earned = GREATEST(ch.xp_reward / 4, 25) WHERE id = participant.id;
          END LOOP;

          UPDATE public.challenges SET status = 'cancelled' WHERE id = p_challenge_id;
          RETURN jsonb_build_object('status', 'cancelled', 'reason', 'insufficient_participants');
        END IF;
      END;
    END IF;

    -- Find winner: highest progress, tiebreaker = earliest to reach max
    SELECT cp.user_id, cp.progress INTO winner_id, winner_progress
    FROM public.challenge_participants cp
    JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
    WHERE cp.challenge_id = p_challenge_id
    ORDER BY cp.progress DESC, cp.joined_at ASC
    LIMIT 1;

    -- Award XP
    FOR participant IN
      SELECT cp.* FROM public.challenge_participants cp
      JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
      WHERE cp.challenge_id = p_challenge_id
    LOOP
      IF participant.user_id = winner_id THEN
        -- Winner gets full reward
        PERFORM private.award_xp_internal(participant.user_id, ch.xp_reward, 'challenge', ch.id, 'Challenge winner: ' || ch.title);
        UPDATE public.challenge_participants SET
          xp_earned = ch.xp_reward,
          target_met = (ch.target_value IS NOT NULL AND participant.progress >= ch.target_value)
        WHERE id = participant.id;
      ELSE
        -- Others get 25% participation
        PERFORM private.award_xp_internal(participant.user_id, GREATEST(ch.xp_reward / 4, 25), 'challenge', ch.id, 'Challenge participation: ' || ch.title);
        UPDATE public.challenge_participants SET
          xp_earned = GREATEST(ch.xp_reward / 4, 25),
          target_met = (ch.target_value IS NOT NULL AND participant.progress >= ch.target_value)
        WHERE id = participant.id;
      END IF;
    END LOOP;

    -- Champion tag for competitive challenges
    IF ch.mode = 'competitive' AND winner_id IS NOT NULL THEN
      -- Clear old champion atomically
      UPDATE public.profiles SET champion_tag = false WHERE champion_tag = true;
      UPDATE public.profiles SET champion_tag = true WHERE id = winner_id;
    END IF;

    -- Post winner feed item
    IF winner_id IS NOT NULL THEN
      INSERT INTO public.feed_items (user_id, type, data)
      VALUES (winner_id, 'challenge_winner', jsonb_build_object('title', ch.title, 'xp', ch.xp_reward));
    END IF;

  ELSIF ch.mode = 'team' THEN
    -- Recompute target_met for all participants before reading it
    -- (client may have set it via challengeProgress.js, but ensure accuracy at finalization)
    IF ch.target_value IS NOT NULL THEN
      UPDATE public.challenge_participants
      SET target_met = (progress >= ch.target_value)
      WHERE challenge_id = p_challenge_id;
    END IF;

    -- Count active participants who met target
    SELECT COUNT(*) FILTER (WHERE cp.target_met), COUNT(*)
    INTO team_met, team_total
    FROM public.challenge_participants cp
    JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
    WHERE cp.challenge_id = p_challenge_id;

    team_pct := CASE WHEN team_total > 0 THEN (team_met::numeric / team_total) ELSE 0 END;

    -- Graduated team rewards
    FOR participant IN
      SELECT cp.* FROM public.challenge_participants cp
      JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
      WHERE cp.challenge_id = p_challenge_id
    LOOP
      DECLARE
        reward int;
      BEGIN
        IF team_pct >= 1.0 THEN reward := ch.xp_reward;             -- 100% met
        ELSIF team_pct >= 0.7 THEN reward := ch.xp_reward * 3 / 4;  -- 70%+
        ELSIF team_pct >= 0.5 THEN reward := ch.xp_reward / 2;      -- 50%+
        ELSE reward := 0;                                            -- <50% → no reward
        END IF;

        PERFORM private.award_xp_internal(participant.user_id, reward, 'challenge', ch.id, 'Team challenge: ' || ch.title);
        UPDATE public.challenge_participants SET xp_earned = reward WHERE id = participant.id;
      END;
    END LOOP;

    -- Post team challenge completion to feed for all active participants
    FOR participant IN
      SELECT cp.user_id FROM public.challenge_participants cp
      JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
      WHERE cp.challenge_id = p_challenge_id
    LOOP
      INSERT INTO public.feed_items (user_id, type, data)
      VALUES (participant.user_id, 'challenge_complete', jsonb_build_object(
        'title', ch.title,
        'team_pct', team_pct
      ));
    END LOOP;
  END IF;

  -- Mark completed
  UPDATE public.challenges SET status = 'completed' WHERE id = p_challenge_id;

  -- Team Effort group badge: 3 team challenges where all active members hit target
  IF ch.mode = 'team' AND team_pct >= 1.0 THEN
    DECLARE
      perfect_team_count int;
    BEGIN
      SELECT COUNT(*) INTO perfect_team_count
      FROM public.challenges c
      WHERE c.mode = 'team' AND c.status = 'completed'
        AND EXISTS (
          SELECT 1 FROM public.challenge_participants cp2
          JOIN public.profiles p2 ON p2.id = cp2.user_id AND p2.is_held = false
          WHERE cp2.challenge_id = c.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.challenge_participants cp3
          JOIN public.profiles p3 ON p3.id = cp3.user_id AND p3.is_held = false
          WHERE cp3.challenge_id = c.id AND cp3.target_met = false
        );

      IF perfect_team_count >= 3 THEN
        FOR participant IN
          SELECT cp.user_id FROM public.challenge_participants cp
          JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
          WHERE cp.challenge_id = p_challenge_id
        LOOP
          PERFORM private.award_badge(participant.user_id, 'team_effort', 150);
        END LOOP;
      END IF;
    END;
  END IF;

  -- Check Challenge Finisher badge for all active (non-held) participants
  FOR participant IN
    SELECT cp.user_id FROM public.challenge_participants cp
    JOIN public.profiles p ON p.id = cp.user_id AND p.is_held = false
    WHERE cp.challenge_id = p_challenge_id
  LOOP
    DECLARE
      completed_count int;
    BEGIN
      SELECT COUNT(*) INTO completed_count
      FROM public.challenge_participants cp2
      JOIN public.challenges c2 ON c2.id = cp2.challenge_id AND c2.status = 'completed'
      WHERE cp2.user_id = participant.user_id;

      IF completed_count >= 3 THEN
        PERFORM private.award_badge(participant.user_id, 'challenge_finisher', 100);
      END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object('status', 'completed', 'winner_id', winner_id);
END;
$$;

-- ============================================================
-- TRIGGER: auto-join all active members for team challenges
-- ============================================================

CREATE OR REPLACE FUNCTION public.auto_join_team_challenge()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.mode = 'team' THEN
    INSERT INTO public.challenge_participants (challenge_id, user_id)
    SELECT NEW.id, p.id
    FROM public.profiles p
    WHERE p.is_held = false
    ON CONFLICT (challenge_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_join_team
  AFTER INSERT ON public.challenges
  FOR EACH ROW EXECUTE FUNCTION public.auto_join_team_challenge();

-- ============================================================
-- GRANTS
-- ============================================================
GRANT EXECUTE ON FUNCTION public.finalize_challenge(uuid) TO authenticated;
