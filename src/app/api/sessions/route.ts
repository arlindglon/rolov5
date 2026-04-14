import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// POST /api/sessions - Save a new session
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sessionName = body.session_name || body.sessionName;
    const historyEntries = body.history_entries || body.historyEntries;
    const history = body.history;
    const bankroll = body.bankroll;
    const startingBankroll = body.starting_bankroll || body.startingBankroll;
    const uniqueIdCounter = body.unique_id_counter || body.uniqueIdCounter;
    const winRateStats = body.win_rate_stats || body.winRateStats;
    const totalSpins = body.total_spins || body.totalSpins;

    if (!sessionName || !Array.isArray(history)) {
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
    }

    const sessionId = body.id || null;
    const payload = {
      session_name: sessionName,
      history: history,
      history_entries: historyEntries,
      bankroll: bankroll || 1000,
      starting_bankroll: startingBankroll || 1000,
      unique_id_counter: uniqueIdCounter || 1,
      win_rate_stats: winRateStats || { totalBets: 0, totalWins: 0, winRate: 0, last10WinRate: 0, recentStreak: '-', streakLength: 0 },
      total_spins: totalSpins || history.length,
    };

    // If sessionId exists, update; otherwise insert new
    let data, error;
    if (sessionId) {
      const result = await supabase
        .from('sessions')
        .update(payload)
        .eq('id', sessionId)
        .select()
        .single();
      data = result.data;
      error = result.error;
    } else {
      const result = await supabase
        .from('sessions')
        .insert(payload)
        .select()
        .single();
      data = result.data;
      error = result.error;
    }

    if (error) {
      console.error('Supabase upsert error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Session save error:', error);
    return NextResponse.json({ error: 'Failed to save session' }, { status: 500 });
  }
}

// GET /api/sessions - List all sessions
export async function GET() {
  try {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase fetch error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Session fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch sessions' }, { status: 500 });
  }
}

// DELETE /api/sessions?id=xxx - Delete a session
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Session ID required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('sessions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Supabase delete error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Session delete error:', error);
    return NextResponse.json({ error: 'Failed to delete session' }, { status: 500 });
  }
}
