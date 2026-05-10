-- ============================================================
-- FitCrew Phase 1: Foundation Migration
-- Tables: profiles, app_settings, login_attempts
-- Functions: check_username_exists, update_profile, on_auth_user_created,
--            admin_reset_pin, admin_delete_user, delete_own_account,
--            admin_toggle_hold, admin_toggle_admin
-- ============================================================

-- Enable pgcrypto for password hashing (admin_reset_pin)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create private schema for internal functions
CREATE SCHEMA IF NOT EXISTS private;

-- ============================================================
-- TABLES
-- ============================================================

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  username text UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 3 AND 20),
  display_name text CHECK (char_length(display_name) <= 50),
  avatar_url text CHECK (char_length(avatar_url) <= 500),
  is_admin boolean DEFAULT false,
  is_held boolean DEFAULT false,
  weight_unit text DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lbs')),
  distance_unit text DEFAULT 'km' CHECK (distance_unit IN ('km', 'miles')),
  water_goal int DEFAULT 4 CHECK (water_goal BETWEEN 2 AND 8),
  sleep_goal numeric DEFAULT 7 CHECK (sleep_goal BETWEEN 5 AND 12),
  theme text DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  notify_nudges boolean DEFAULT true,
  notify_streaks boolean DEFAULT true,
  notify_challenges boolean DEFAULT true,
  pinned_badges text[] DEFAULT '{}',
  total_xp bigint DEFAULT 0,
  level int DEFAULT 1,
  daily_streak int DEFAULT 0,
  weekly_streak int DEFAULT 0,
  longest_streak int DEFAULT 0,
  rest_days_remaining int DEFAULT 2,
  streak_last_logged_date date,
  streak_processed_through date,
  streak_broken_at timestamptz,
  streak_just_recovered boolean DEFAULT false,
  last_weekly_reset_date date,
  last_week_rank int,
  last_week_xp bigint DEFAULT 0,
  champion_tag boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.app_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  registration_locked boolean DEFAULT false,
  auto_hold_new_users boolean DEFAULT false
);

-- Seed app_settings with initial row
INSERT INTO public.app_settings (id, registration_locked, auto_hold_new_users)
VALUES (1, false, false);

CREATE TABLE public.login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL,
  attempts int DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz DEFAULT now()
);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- 1. check_username_exists — anon-safe, returns boolean only
CREATE OR REPLACE FUNCTION public.check_username_exists(target_username text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.profiles WHERE username = lower(target_username));
END;
$$;

-- Grant anon access so pre-auth username check works
GRANT EXECUTE ON FUNCTION public.check_username_exists(text) TO anon;
GRANT EXECUTE ON FUNCTION public.check_username_exists(text) TO authenticated;

-- 2. on_auth_user_created — trigger function for auto-creating profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  extracted_username text;
  profile_count int;
  should_hold boolean;
BEGIN
  -- Extract username from synthetic email (strip @fitcrew.local)
  extracted_username := split_part(NEW.email, '@', 1);

  -- Check if this is the first user (becomes admin)
  SELECT COUNT(*) INTO profile_count FROM public.profiles;

  -- Check auto_hold setting
  SELECT auto_hold_new_users INTO should_hold FROM public.app_settings WHERE id = 1;

  INSERT INTO public.profiles (
    id,
    username,
    display_name,
    is_admin,
    is_held,
    streak_processed_through,
    created_at
  ) VALUES (
    NEW.id,
    extracted_username,
    extracted_username,
    (profile_count = 0),
    COALESCE(should_hold, false),
    ((NOW() AT TIME ZONE 'Asia/Kolkata')::date - 1),
    NOW()
  );

  RETURN NEW;
END;
$$;

-- Attach trigger to auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. update_profile — whitelisted fields only
CREATE OR REPLACE FUNCTION public.update_profile(fields jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  allowed_keys text[] := ARRAY[
    'display_name', 'avatar_url', 'weight_unit', 'distance_unit',
    'water_goal', 'sleep_goal', 'theme', 'notify_nudges',
    'notify_streaks', 'notify_challenges', 'pinned_badges'
  ];
  field_key text;
BEGIN
  -- Validate all keys are allowed
  FOR field_key IN SELECT jsonb_object_keys(fields) LOOP
    IF NOT (field_key = ANY(allowed_keys)) THEN
      RAISE EXCEPTION 'Field "%" is not allowed', field_key;
    END IF;
  END LOOP;

  -- Validate pinned_badges max 3
  IF fields ? 'pinned_badges' AND jsonb_array_length(fields->'pinned_badges') > 3 THEN
    RAISE EXCEPTION 'Maximum 3 pinned badges allowed';
  END IF;

  -- Apply updates (use CASE WHEN for fields that could be set to null/empty)
  UPDATE public.profiles SET
    display_name = CASE WHEN fields ? 'display_name' THEN fields->>'display_name' ELSE display_name END,
    avatar_url = CASE WHEN fields ? 'avatar_url' THEN fields->>'avatar_url' ELSE avatar_url END,
    weight_unit = COALESCE(fields->>'weight_unit', weight_unit),
    distance_unit = COALESCE(fields->>'distance_unit', distance_unit),
    water_goal = COALESCE((fields->>'water_goal')::int, water_goal),
    sleep_goal = COALESCE((fields->>'sleep_goal')::numeric, sleep_goal),
    theme = COALESCE(fields->>'theme', theme),
    notify_nudges = COALESCE((fields->>'notify_nudges')::boolean, notify_nudges),
    notify_streaks = COALESCE((fields->>'notify_streaks')::boolean, notify_streaks),
    notify_challenges = COALESCE((fields->>'notify_challenges')::boolean, notify_challenges),
    pinned_badges = CASE
      WHEN fields ? 'pinned_badges' THEN ARRAY(SELECT jsonb_array_elements_text(fields->'pinned_badges'))
      ELSE pinned_badges
    END,
    updated_at = now()
  WHERE id = auth.uid();
END;
$$;

-- 4. admin_reset_pin
CREATE OR REPLACE FUNCTION public.admin_reset_pin(target_user_id uuid, new_pin text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    RAISE EXCEPTION 'Only admins can reset PINs';
  END IF;

  -- Validate PIN is 6 digits
  IF new_pin !~ '^\d{6}$' THEN
    RAISE EXCEPTION 'PIN must be exactly 6 digits';
  END IF;

  -- Update the password in auth.users
  UPDATE auth.users
  SET encrypted_password = crypt(new_pin, gen_salt('bf'))
  WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

-- 5. admin_delete_user
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;

  -- Prevent admin from deleting themselves if they're the last admin
  IF target_user_id = auth.uid() THEN
    IF (SELECT COUNT(*) FROM public.profiles WHERE is_admin = true) <= 1 THEN
      RAISE EXCEPTION 'Cannot delete the last admin. Promote someone else first';
    END IF;
  END IF;

  -- Delete from auth.users — CASCADE handles all related data
  DELETE FROM auth.users WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

-- 6. delete_own_account
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if user is the last admin
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    IF (SELECT COUNT(*) FROM public.profiles WHERE is_admin = true) <= 1 THEN
      RAISE EXCEPTION 'Cannot delete the last admin. Promote someone else first';
    END IF;
  END IF;

  -- Delete from auth.users — CASCADE handles all related data
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

-- 7. admin_toggle_hold
CREATE OR REPLACE FUNCTION public.admin_toggle_hold(target_user_id uuid, hold_status boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    RAISE EXCEPTION 'Only admins can hold/activate users';
  END IF;

  IF hold_status = true THEN
    -- Put user on hold
    UPDATE public.profiles
    SET is_held = true, updated_at = now()
    WHERE id = target_user_id;
  ELSE
    -- Activate user — reset streak state for fresh start
    UPDATE public.profiles
    SET
      is_held = false,
      daily_streak = 0,
      streak_processed_through = ((NOW() AT TIME ZONE 'Asia/Kolkata')::date - 1),
      streak_broken_at = null,
      rest_days_remaining = 2,
      streak_last_logged_date = null,
      streak_just_recovered = false,
      updated_at = now()
    WHERE id = target_user_id;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

-- 8. admin_toggle_admin
CREATE OR REPLACE FUNCTION public.admin_toggle_admin(target_user_id uuid, admin_status boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true) THEN
    RAISE EXCEPTION 'Only admins can promote/demote admins';
  END IF;

  -- Prevent last admin from being demoted
  IF admin_status = false THEN
    IF (SELECT COUNT(*) FROM public.profiles WHERE is_admin = true) <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last admin';
    END IF;
  END IF;

  UPDATE public.profiles
  SET is_admin = admin_status, updated_at = now()
  WHERE id = target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;
END;
$$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- profiles: all authenticated can read
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- profiles: block direct INSERT (handled by on_auth_user_created trigger, which is SECURITY DEFINER)
CREATE POLICY "profiles_insert_deny" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (false);

-- profiles: block direct UPDATE for all users (must use update_profile/admin RPCs, which are SECURITY DEFINER)
CREATE POLICY "profiles_update_deny" ON public.profiles
  FOR UPDATE TO authenticated
  USING (false);

-- profiles: block direct DELETE (admin_delete_user deletes from auth.users, CASCADE handles profiles)
CREATE POLICY "profiles_delete_deny" ON public.profiles
  FOR DELETE TO authenticated
  USING (false);

-- app_settings: all authenticated + anon can read
CREATE POLICY "app_settings_select_auth" ON public.app_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "app_settings_select_anon" ON public.app_settings
  FOR SELECT TO anon
  USING (true);

-- app_settings: only admins can update
CREATE POLICY "app_settings_update" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true));

-- app_settings: block INSERT (single-row table, seeded on creation)
CREATE POLICY "app_settings_insert_deny" ON public.app_settings
  FOR INSERT WITH CHECK (false);

-- app_settings: block DELETE
CREATE POLICY "app_settings_delete_deny" ON public.app_settings
  FOR DELETE USING (false);

-- login_attempts: deny all direct access (all access goes through SECURITY DEFINER RPCs)
CREATE POLICY "login_attempts_deny_all" ON public.login_attempts
  FOR ALL USING (false);

-- ============================================================
-- STORAGE
-- ============================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "avatar_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "avatar_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "avatar_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'avatars');

-- ============================================================
-- LOGIN LOCKOUT FUNCTIONS (anon-safe RPCs)
-- ============================================================

-- check_login_lockout: returns lockout state for a username
CREATE OR REPLACE FUNCTION public.check_login_lockout(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
BEGIN
  SELECT * INTO rec FROM public.login_attempts WHERE username = lower(p_username);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('locked', false, 'attempts', 0);
  END IF;

  RETURN jsonb_build_object(
    'locked', (rec.locked_until IS NOT NULL AND rec.locked_until > NOW()),
    'locked_until', rec.locked_until,
    'attempts', rec.attempts
  );
END;
$$;

-- record_login_attempt: tracks failed attempts and clears on success
CREATE OR REPLACE FUNCTION public.record_login_attempt(p_username text, p_success boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized text := lower(p_username);
  new_attempts int;
  lock_until timestamptz;
BEGIN
  IF p_success THEN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Authentication required to clear login attempts';
    END IF;
    UPDATE public.login_attempts
    SET attempts = 0, locked_until = null, updated_at = now()
    WHERE username = normalized;
    RETURN jsonb_build_object('locked', false, 'attempts', 0);
  END IF;

  -- Failed attempt: single atomic upsert — no SELECT race
  INSERT INTO public.login_attempts (username, attempts, updated_at)
  VALUES (normalized, 1, now())
  ON CONFLICT (username) DO UPDATE SET
    attempts = public.login_attempts.attempts + 1,
    locked_until = CASE
      WHEN public.login_attempts.attempts + 1 >= 5 THEN NOW() + interval '15 minutes'
      ELSE public.login_attempts.locked_until
    END,
    updated_at = now()
  RETURNING attempts, locked_until INTO new_attempts, lock_until;

  RETURN jsonb_build_object(
    'locked', (lock_until IS NOT NULL AND lock_until > NOW()),
    'locked_until', lock_until,
    'attempts', new_attempts
  );
END;
$$;

-- ============================================================
-- GRANTS
-- ============================================================
GRANT EXECUTE ON FUNCTION public.update_profile(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_pin(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_hold(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_toggle_admin(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_login_lockout(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_login_attempt(text, boolean) TO anon, authenticated;
