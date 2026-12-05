ALTER POLICY capacity_alert_prefs_select_own ON public.capacity_alert_prefs
  USING (public.has_role(auth.uid(), 'sales_rep'::public.app_role) AND public.current_sales_rep_code() IS NOT NULL AND public.current_sales_rep_code() = rep_code);

ALTER POLICY capacity_alerts_select_own_rep ON public.capacity_alerts
  USING (public.has_role(auth.uid(), 'sales_rep'::public.app_role) AND public.current_sales_rep_code() IS NOT NULL AND public.current_sales_rep_code() = ANY (rep_codes));

CREATE OR REPLACE FUNCTION public.guard_profile_rep_code()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.sales_rep_code IS DISTINCT FROM OLD.sales_rep_code
     AND auth.uid() IS NOT NULL
     AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only an admin can change a sales rep code' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_profile_rep_code() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_guard_rep_code ON public.profiles;
CREATE TRIGGER profiles_guard_rep_code BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_rep_code();

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid()
          OR (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'::public.app_role)
              AND NOT private.is_branch_manager(auth.uid())))
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
     AND (_role = 'branch_manager'::public.app_role OR NOT private.is_branch_manager(_user_id));
$function$;