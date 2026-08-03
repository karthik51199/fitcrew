-- ============================================================================
-- Migration: Fix admin_reset_pin to explicitly reference pgcrypto functions
--
-- Reason:
-- The pgcrypto extension is installed in the "extensions" schema.
-- Since this SECURITY DEFINER function uses a restricted search_path,
-- crypt() and gen_salt() must be schema-qualified.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_reset_pin(
    target_user_id uuid,
    new_pin text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
    -- Verify caller is an admin
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND is_admin = TRUE
    ) THEN
        RAISE EXCEPTION 'Only admins can reset PINs';
    END IF;

    -- Validate PIN is exactly 6 digits
    IF new_pin !~ '^\d{6}$' THEN
        RAISE EXCEPTION 'PIN must be exactly 6 digits';
    END IF;

    -- Update the user's password
    UPDATE auth.users
    SET encrypted_password = extensions.crypt(
        new_pin,
        extensions.gen_salt('bf')
    )
    WHERE id = target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User not found';
    END IF;
END;
$function$;