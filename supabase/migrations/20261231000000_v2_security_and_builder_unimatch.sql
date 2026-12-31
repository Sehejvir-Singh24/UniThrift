-- ============================================================================
-- UniThrift & UniMatch v2 — Security Hardening + Builder/Squads Schema
-- Run this once in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/bwhvbynmqubjwgonsywd/sql/new
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SAFE ADMIN HELPER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

-- ============================================================================
-- 2. EXTEND PROFILES FOR DU-WIDE CAMPUS CONNECTIONS & TEAMMATE SWIPING
-- ============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS stream TEXT,
  ADD COLUMN IF NOT EXISTS headline TEXT,
  ADD COLUMN IF NOT EXISTS builder_role TEXT,
  ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS open_to TEXT[] DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS github_url TEXT,
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT,
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
  ADD COLUMN IF NOT EXISTS projects JSONB DEFAULT '[]'::JSONB,
  ADD COLUMN IF NOT EXISTS availability_status TEXT DEFAULT 'open';

-- ============================================================================
-- 3. LOCK DOWN PROFILES RLS (FIXES S1 & S2: NO SELF-ADMIN, NO ANON PII SCRAPING)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can select all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow authenticated read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow anon read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile." ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can delete any profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow delete profiles" ON public.profiles;

-- Only the user themselves or an admin can read full profile rows (with email/phone/ID URL)
CREATE POLICY "Users and admins can read private profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ( auth.uid() = id OR public.is_admin() );

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ( auth.uid() = id );

-- Only own profile or admin can update
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ( auth.uid() = id OR public.is_admin() )
  WITH CHECK ( auth.uid() = id OR public.is_admin() );

CREATE POLICY "Users or admins can delete profile"
  ON public.profiles FOR DELETE
  TO authenticated
  USING ( auth.uid() = id OR public.is_admin() );

-- Trigger: block non-admins from escalating role or spoofing verification flags
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / SQL editor (auth.uid() IS NULL) and verified admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.is_verified := OLD.is_verified;
    NEW.verification_feedback := OLD.verification_feedback;
    -- Allow user to transition verification_status to 'pending' when submitting ID, never 'verified'
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
       AND NEW.verification_status <> 'pending' THEN
      NEW.verification_status := OLD.verification_status;
    END IF;
    IF NEW.unimatch_verification_status IS DISTINCT FROM OLD.unimatch_verification_status
       AND NEW.unimatch_verification_status <> 'pending' THEN
      NEW.unimatch_verification_status := OLD.unimatch_verification_status;
    END IF;
  END IF;
  NEW.updated_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Safe public builder/seller projection (ZERO private PII: no email, phone, father_name, id_url)
CREATE OR REPLACE VIEW public.public_profiles
WITH (security_invoker = false) AS
SELECT
  id,
  full_name,
  avatar_url,
  profile_photos,
  college,
  stream,
  major,
  year_of_study,
  is_verified,
  headline,
  builder_role,
  skills,
  interests,
  open_to,
  bio,
  github_url,
  linkedin_url,
  portfolio_url,
  projects,
  availability_status,
  created_at
FROM public.profiles
WHERE full_name IS DISTINCT FROM '[Deleted User]';

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- ============================================================================
-- 4. LOCK DOWN ID_CARDS BUCKET (FIXES S2) & ADMIN AUTO-APPROVE RPC (FIXES S3)
-- ============================================================================
UPDATE storage.buckets SET public = false WHERE id = 'id_cards';

DROP POLICY IF EXISTS "Anyone can view id_cards" ON storage.objects;
DROP POLICY IF EXISTS "Owners and admins can view id_cards" ON storage.objects;
CREATE POLICY "Owners and admins can view id_cards"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'id_cards'
    AND (
      public.is_admin()
      OR name LIKE (auth.uid()::text || '%')
    )
  );

CREATE OR REPLACE FUNCTION public.admin_auto_approve_all_verifications()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  approved_count INTEGER;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. Admins only.';
  END IF;

  WITH updated AS (
    UPDATE public.profiles
    SET
      is_verified = true,
      verification_status = 'verified',
      unimatch_verification_status = 'verified',
      verification_feedback = NULL
    WHERE
      (is_verified = false OR is_verified IS NULL)
      AND (
        verification_status = 'pending'
        OR unimatch_verification_status = 'pending'
        OR (id_url IS NOT NULL AND id_url <> '')
      )
    RETURNING id
  )
  SELECT count(*) INTO approved_count FROM updated;

  RETURN approved_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_auto_approve_all_verifications() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_auto_approve_all_verifications() TO authenticated;

-- ============================================================================
-- 5. HARDEN PRODUCTS TABLE (FIXES 'New' CONDITION BUG & FREE BOOST TAMPERING)
-- ============================================================================
DO $$
DECLARE
  c_name TEXT;
BEGIN
  SELECT conname INTO c_name
  FROM pg_constraint
  WHERE conrelid = 'public.products'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%condition%';
  IF c_name IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.products DROP CONSTRAINT ' || quote_ident(c_name);
  END IF;
END $$;

ALTER TABLE public.products
  ADD CONSTRAINT products_condition_check
  CHECK (condition IN ('New', 'Like New', 'Good', 'Fair', 'Poor'));

-- Allow any authenticated student to list products (verified badge is shown separately)
DROP POLICY IF EXISTS "Verified users can insert products." ON public.products;
DROP POLICY IF EXISTS "Authenticated users can insert own products" ON public.products;
CREATE POLICY "Authenticated users can insert own products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK ( auth.uid() = seller_id );

DROP POLICY IF EXISTS "Verified users can update their own products." ON public.products;
DROP POLICY IF EXISTS "Sellers and admins can update products" ON public.products;
CREATE POLICY "Sellers and admins can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING ( auth.uid() = seller_id OR public.is_admin() )
  WITH CHECK ( auth.uid() = seller_id OR public.is_admin() );

DROP POLICY IF EXISTS "Verified users can delete their own products." ON public.products;
DROP POLICY IF EXISTS "Sellers and admins can delete products" ON public.products;
CREATE POLICY "Sellers and admins can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING ( auth.uid() = seller_id OR public.is_admin() );

-- Prevent sellers from toggling is_boosted directly from the browser
CREATE OR REPLACE FUNCTION public.prevent_client_boost_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_boosted := false;
      NEW.boosted_at := NULL;
      NEW.boosted_until := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.is_boosted := OLD.is_boosted;
      NEW.boosted_at := OLD.boosted_at;
      NEW.boosted_until := OLD.boosted_until;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_client_boost_tampering ON public.products;
CREATE TRIGGER trg_prevent_client_boost_tampering
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_client_boost_tampering();

-- Allow free pre-purchase Q&A messages between buyer and seller on any product
CREATE TABLE IF NOT EXISTS public.product_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  buyer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  seller_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  body TEXT NOT NULL CHECK (char_length(trim(body)) > 0),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_product_messages_thread
  ON public.product_messages(product_id, buyer_id, created_at ASC);

ALTER TABLE public.product_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view product messages" ON public.product_messages;
CREATE POLICY "Participants can view product messages"
  ON public.product_messages FOR SELECT
  TO authenticated
  USING ( auth.uid() = buyer_id OR auth.uid() = seller_id OR public.is_admin() );

DROP POLICY IF EXISTS "Participants can send product messages" ON public.product_messages;
CREATE POLICY "Participants can send product messages"
  ON public.product_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND (auth.uid() = buyer_id OR auth.uid() = seller_id)
  );

-- ============================================================================
-- 6. UNIMATCH v2 — SQUADS, HACKATHON TEAMS & BUILDER COLLABORATION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.squads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Hackathon', 'Startup', 'Case Competition', 'Side Project', 'College Fest')),
  event_name TEXT,
  description TEXT NOT NULL,
  roles_needed TEXT[] DEFAULT '{}'::TEXT[] NOT NULL,
  skills_needed TEXT[] DEFAULT '{}'::TEXT[] NOT NULL,
  team_size INTEGER DEFAULT 4 CHECK (team_size >= 2 AND team_size <= 12),
  college_scope TEXT DEFAULT 'All Delhi Colleges',
  deadline DATE,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'filled', 'closed')) NOT NULL,
  is_featured BOOLEAN DEFAULT false NOT NULL,
  featured_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_squads_status_featured
  ON public.squads(status, is_featured DESC, created_at DESC);

ALTER TABLE public.squads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view open squads" ON public.squads;
CREATE POLICY "Anyone can view open squads"
  ON public.squads FOR SELECT
  USING ( true );

DROP POLICY IF EXISTS "Authenticated users can create squads" ON public.squads;
CREATE POLICY "Authenticated users can create squads"
  ON public.squads FOR INSERT
  TO authenticated
  WITH CHECK ( auth.uid() = creator_id );

DROP POLICY IF EXISTS "Creators and admins can update squads" ON public.squads;
CREATE POLICY "Creators and admins can update squads"
  ON public.squads FOR UPDATE
  TO authenticated
  USING ( auth.uid() = creator_id OR public.is_admin() )
  WITH CHECK ( auth.uid() = creator_id OR public.is_admin() );

DROP POLICY IF EXISTS "Creators and admins can delete squads" ON public.squads;
CREATE POLICY "Creators and admins can delete squads"
  ON public.squads FOR DELETE
  TO authenticated
  USING ( auth.uid() = creator_id OR public.is_admin() );

-- Prevent client tampering with squad featured boost
CREATE OR REPLACE FUNCTION public.prevent_squad_feature_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_featured := false;
      NEW.featured_until := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.is_featured := OLD.is_featured;
      NEW.featured_until := OLD.featured_until;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_squad_feature_tampering ON public.squads;
CREATE TRIGGER trg_prevent_squad_feature_tampering
  BEFORE INSERT OR UPDATE ON public.squads
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_squad_feature_tampering();

-- Squad Applications
CREATE TABLE IF NOT EXISTS public.squad_applications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  squad_id UUID REFERENCES public.squads(id) ON DELETE CASCADE NOT NULL,
  applicant_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role_applied TEXT NOT NULL,
  pitch TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(squad_id, applicant_id)
);

ALTER TABLE public.squad_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants and squad creators can view applications" ON public.squad_applications;
CREATE POLICY "Applicants and squad creators can view applications"
  ON public.squad_applications FOR SELECT
  TO authenticated
  USING (
    auth.uid() = applicant_id
    OR EXISTS (SELECT 1 FROM public.squads s WHERE s.id = squad_id AND s.creator_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Users can apply to squads" ON public.squad_applications;
CREATE POLICY "Users can apply to squads"
  ON public.squad_applications FOR INSERT
  TO authenticated
  WITH CHECK ( auth.uid() = applicant_id );

DROP POLICY IF EXISTS "Squad creators can update application status" ON public.squad_applications;
CREATE POLICY "Squad creators can update application status"
  ON public.squad_applications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.squads s WHERE s.id = squad_id AND s.creator_id = auth.uid())
    OR auth.uid() = applicant_id
    OR public.is_admin()
  );

-- Direct Collab Invites (Builder -> Builder)
CREATE TABLE IF NOT EXISTS public.collab_invites (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  squad_id UUID REFERENCES public.squads(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('Hackathon', 'Startup', 'Case Competition', 'Side Project', 'Freelance / Gig')),
  message TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  CHECK (sender_id <> receiver_id)
);

ALTER TABLE public.collab_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their collab invites" ON public.collab_invites;
CREATE POLICY "Users can view their collab invites"
  ON public.collab_invites FOR SELECT
  TO authenticated
  USING ( auth.uid() = sender_id OR auth.uid() = receiver_id OR public.is_admin() );

DROP POLICY IF EXISTS "Users can send collab invites" ON public.collab_invites;
CREATE POLICY "Users can send collab invites"
  ON public.collab_invites FOR INSERT
  TO authenticated
  WITH CHECK ( auth.uid() = sender_id );

DROP POLICY IF EXISTS "Receivers can respond to collab invites" ON public.collab_invites;
CREATE POLICY "Receivers can respond to collab invites"
  ON public.collab_invites FOR UPDATE
  TO authenticated
  USING ( auth.uid() = receiver_id OR auth.uid() = sender_id OR public.is_admin() );

-- Collab Messages (Unlocked once invite, swipe match, or application is accepted)
CREATE TABLE IF NOT EXISTS public.collab_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  thread_type TEXT NOT NULL CHECK (thread_type IN ('invite', 'squad', 'match')),
  thread_id UUID NOT NULL,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  body TEXT NOT NULL CHECK (char_length(trim(body)) > 0),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_collab_messages_thread
  ON public.collab_messages(thread_type, thread_id, created_at ASC);

ALTER TABLE public.collab_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view collab messages" ON public.collab_messages;
CREATE POLICY "Participants can view collab messages"
  ON public.collab_messages FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR (
      thread_type = 'match' AND EXISTS (
        SELECT 1 FROM public.unimatch_matches m
        WHERE m.id = thread_id AND (m.user1_id = auth.uid() OR m.user2_id = auth.uid())
      )
    )
    OR (
      thread_type = 'invite' AND EXISTS (
        SELECT 1 FROM public.collab_invites ci
        WHERE ci.id = thread_id AND ci.status = 'accepted'
          AND (ci.sender_id = auth.uid() OR ci.receiver_id = auth.uid())
      )
    )
    OR (
      thread_type = 'squad' AND (
        EXISTS (SELECT 1 FROM public.squads s WHERE s.id = thread_id AND s.creator_id = auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.squad_applications sa
          WHERE sa.squad_id = thread_id AND sa.applicant_id = auth.uid() AND sa.status = 'accepted'
        )
      )
    )
  );

DROP POLICY IF EXISTS "Participants can send collab messages" ON public.collab_messages;
CREATE POLICY "Participants can send collab messages"
  ON public.collab_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND (
      (
        thread_type = 'match' AND EXISTS (
          SELECT 1 FROM public.unimatch_matches m
          WHERE m.id = thread_id AND (m.user1_id = auth.uid() OR m.user2_id = auth.uid())
        )
      )
      OR (
        thread_type = 'invite' AND EXISTS (
          SELECT 1 FROM public.collab_invites ci
          WHERE ci.id = thread_id AND ci.status = 'accepted'
            AND (ci.sender_id = auth.uid() OR ci.receiver_id = auth.uid())
        )
      )
      OR (
        thread_type = 'squad' AND (
          EXISTS (SELECT 1 FROM public.squads s WHERE s.id = thread_id AND s.creator_id = auth.uid())
          OR EXISTS (
            SELECT 1 FROM public.squad_applications sa
            WHERE sa.squad_id = thread_id AND sa.applicant_id = auth.uid() AND sa.status = 'accepted'
          )
        )
      )
    )
  );

-- ============================================================================
-- 7. B2B MONETIZATION: SPONSORED CAMPUS OPPORTUNITIES & GIGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sponsored_opportunities (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sponsor_name TEXT NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Hackathon Sponsor', 'Paid Student Gig', 'PG Partner', 'Campus Deal')),
  description TEXT NOT NULL,
  cta_label TEXT DEFAULT 'Learn More' NOT NULL,
  cta_url TEXT NOT NULL,
  badge TEXT,
  is_active BOOLEAN DEFAULT true NOT NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.sponsored_opportunities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active sponsored opportunities" ON public.sponsored_opportunities;
CREATE POLICY "Anyone can view active sponsored opportunities"
  ON public.sponsored_opportunities FOR SELECT
  USING ( is_active = true AND (expires_at IS NULL OR expires_at > now()) );

DROP POLICY IF EXISTS "Admins manage sponsored opportunities" ON public.sponsored_opportunities;
CREATE POLICY "Admins manage sponsored opportunities"
  ON public.sponsored_opportunities FOR ALL
  TO authenticated
  USING ( public.is_admin() )
  WITH CHECK ( public.is_admin() );

-- Update payment_transactions purpose constraint to also support 'squad_feature'
DO $$
DECLARE
  c_name TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'payment_transactions') THEN
    SELECT conname INTO c_name
    FROM pg_constraint
    WHERE conrelid = 'public.payment_transactions'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%purpose%';
    IF c_name IS NOT NULL THEN
      EXECUTE 'ALTER TABLE public.payment_transactions DROP CONSTRAINT ' || quote_ident(c_name);
    END IF;
    ALTER TABLE public.payment_transactions
      ADD CONSTRAINT payment_transactions_purpose_check
      CHECK (purpose IN ('reservation', 'flatmate_unlock', 'boost', 'squad_feature'));
  END IF;
END $$;

-- ============================================================================
-- 8. HARDEN OFFERS & RESERVATIONS (PREVENT BUYER SELF-ACCEPT & UNPAID RESERVES)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.guard_offer_updates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    -- Buyers cannot accept/counter their own offers or tamper with seller_id/product_id
    IF auth.uid() = OLD.buyer_id AND auth.uid() <> OLD.seller_id THEN
      IF NEW.status IN ('Accepted', 'Countered') AND NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Only the seller can accept or counter an offer.';
      END IF;
      NEW.seller_id := OLD.seller_id;
      NEW.buyer_id := OLD.buyer_id;
      NEW.product_id := OLD.product_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_offer_updates ON public.offers;
CREATE TRIGGER trg_guard_offer_updates
  BEFORE UPDATE ON public.offers
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_offer_updates();

-- Prevent bypassing UPI payment by inserting reservations directly from browser
DROP POLICY IF EXISTS "Buyers can insert reservations" ON public.reservations;

COMMIT;
