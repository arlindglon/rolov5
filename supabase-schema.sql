-- ============================================
-- ROULETTE MASTER PRO - SUPABASE SQL SCHEMA
-- এই SQL টি আপনার Supabase SQL Editor এ রান করুন
-- ============================================

-- সেশন টেবিল তৈরি করুন
CREATE TABLE IF NOT EXISTS sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_name TEXT NOT NULL,
    history JSONB DEFAULT '[]'::jsonb,
    history_entries JSONB DEFAULT '[]'::jsonb,
    bankroll INTEGER DEFAULT 1000,
    starting_bankroll INTEGER DEFAULT 1000,
    unique_id_counter INTEGER DEFAULT 1,
    win_rate_stats JSONB DEFAULT '{"totalBets":0,"totalWins":0,"winRate":0,"last10WinRate":0,"recentStreak":"-","streakLength":0}'::jsonb,
    total_spins INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ইনডেক্স তৈরি (পারফরম্যান্সের জন্য)
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC);

-- Row Level Security (RLS) সেটআপ
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

-- সবাইকে রিড করার অনুমতি (anon key দিয়ে)
CREATE POLICY "Allow public read access" ON sessions
    FOR SELECT USING (true);

-- সবাইকে ইনসার্ট করার অনুমতি (anon key দিয়ে)
CREATE POLICY "Allow public insert access" ON sessions
    FOR INSERT WITH CHECK (true);

-- সবাইকে আপডেট করার অনুমতি (anon key দিয়ে)
CREATE POLICY "Allow public update access" ON sessions
    FOR UPDATE USING (true);

-- সবাইকে ডিলিট করার অনুমতি (anon key দিয়ে)
CREATE POLICY "Allow public delete access" ON sessions
    FOR DELETE USING (true);
