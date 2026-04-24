-- ==========================================
-- Bati-Liga: Supabase Database Schema
-- ==========================================

-- 1. Create Profiles Table (Extends Supabase Auth)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  points INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  banned_until TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create Tournaments Table
CREATE TABLE tournaments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  date TIMESTAMP WITH TIME ZONE NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'ongoing', 'finished')),
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Tournament Participants Table
CREATE TABLE tournament_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  result TEXT DEFAULT 'pending' CHECK (result IN ('pending', 'win', 'loss')),
  registered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, tournament_id) -- A user can only register once per tournament
);

-- ==========================================
-- RLS (Row Level Security) Policies
-- ==========================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_participants ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Public profiles are viewable by everyone." 
ON profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile." 
ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile." 
ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Admins can update any profile."
ON profiles FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Tournaments Policies
CREATE POLICY "Tournaments are viewable by everyone." 
ON tournaments FOR SELECT USING (true);

CREATE POLICY "Admins can insert tournaments." 
ON tournaments FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can update tournaments." 
ON tournaments FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Participants Policies
CREATE POLICY "Participants are viewable by everyone." 
ON tournament_participants FOR SELECT USING (true);

CREATE POLICY "Users can register themselves to open tournaments." 
ON tournament_participants FOR INSERT WITH CHECK (
  auth.uid() = user_id AND 
  EXISTS (SELECT 1 FROM tournaments WHERE id = tournament_id AND status = 'open') AND
  -- Check if user is not banned
  NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND banned_until > NOW())
);

CREATE POLICY "Admins can update participants (set results)." 
ON tournament_participants FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- ==========================================
-- Triggers and Functions
-- ==========================================

-- Trigger to automatically create a profile row when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, role)
  VALUES (
    new.id, 
    COALESCE(new.raw_user_meta_data->>'username', 'User_' || substr(new.id::text, 1, 8)),
    COALESCE(new.raw_user_meta_data->>'role', 'user') -- Allow creating admin for testing if passed in metadata (remove in prod!)
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Trigger to update points and level based on results
CREATE OR REPLACE FUNCTION update_user_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.result = 'win' AND OLD.result != 'win' THEN
    UPDATE profiles 
    SET points = points + 10, wins = wins + 1, level = floor((points + 10) / 100) + 1 
    WHERE id = NEW.user_id;
  ELSIF NEW.result = 'loss' AND OLD.result != 'loss' THEN
    -- Puntos +0 por derrota (configurable), solo se añade a losses
    UPDATE profiles 
    SET losses = losses + 1 
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_participant_result_update
  AFTER UPDATE OF result ON tournament_participants
  FOR EACH ROW 
  WHEN (NEW.result IS DISTINCT FROM OLD.result)
  EXECUTE PROCEDURE update_user_stats();
