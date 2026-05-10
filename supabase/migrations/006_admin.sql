-- 006_admin.sql — Admin XP adjustment function
-- Completes the admin function set (reset_pin, delete_user, toggle_hold, toggle_admin already in 001)

CREATE OR REPLACE FUNCTION public.admin_adjust_xp(
  target_user_id uuid,
  p_amount int,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Validate target exists
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = target_user_id
  ) THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Validate reason not empty
  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RAISE EXCEPTION 'Reason is required';
  END IF;

  -- Validate amount is not zero
  IF p_amount = 0 THEN
    RAISE EXCEPTION 'Amount cannot be zero';
  END IF;

  -- Award XP via internal function (no cap validation — admin override)
  -- Allows negative amounts for deductions
  PERFORM private.award_xp_internal(
    target_user_id,
    p_amount,
    'admin_adjustment',
    NULL,
    p_reason
  );
END;
$$;

-- ============================================================
-- GRANTS
-- ============================================================
GRANT EXECUTE ON FUNCTION public.admin_adjust_xp(uuid, int, text) TO authenticated;
