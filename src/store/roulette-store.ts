import { create } from 'zustand';
import {
  Dozen,
  getDozen,
  HistoryEntry,
  generateMasterPrediction,
  analyzeHistory,
  calculateWinRate,
  Prediction,
  AnalysisData,
  computeCorrectionMap,
  applyCorrection,
  PatternResult,
} from '@/lib/roulette-engine';

export interface SessionData {
  id: string;
  session_name: string;
  history: number[];
  history_entries: HistoryEntry[];
  bankroll: number;
  starting_bankroll: number;
  unique_id_counter: number;
  win_rate_stats: ReturnType<typeof calculateWinRate>;
  total_spins: number;
  created_at: string;
}

interface RouletteState {
  history: number[];
  historyEntries: HistoryEntry[];
  uniqueIdCounter: number;
  currentPrediction: Prediction | null;
  analysis: AnalysisData | null;
  winRateStats: ReturnType<typeof calculateWinRate>;
  bankroll: number;
  startingBankroll: number;
  activePrediction: {
    predictedDozens: Dozen[];
    uniqueId: number;
  } | null;
  theme: 'dark' | 'light';

  // FEATURES
  botMode: boolean;
  botAutoConfirm: boolean;
  sessions: SessionData[];
  currentSessionId: string | null;
  isLoadingSession: boolean;
  isSavingSession: boolean;

  addSpin: (number: number) => void;
  addMultipleSpins: (numbers: number[]) => void;
  undoLastSpin: () => void;
  clearAll: () => void;
  confirmBet: (by: 'bot' | 'human') => void;
  toggleTheme: () => void;

  setBotMode: (enabled: boolean) => void;
  setBotAutoConfirm: (enabled: boolean) => void;
  saveSession: (name?: string) => Promise<boolean>;
  loadSessions: () => Promise<void>;
  loadSession: (id: string) => Promise<boolean>;
  deleteSession: (id: string) => Promise<boolean>;
  setCurrentSessionId: (id: string | null) => void;
}

// ============================================
// LOCAL PATTERN DETECTION (same as engine)
// ============================================

function isD1(n: number): boolean { return n > 0 && n < 13; }
function isD2(n: number): boolean { return n > 12 && n < 25; }
function isD3(n: number): boolean { return n > 24 && n < 37; }

function detectPatternLocal(last6: number[]): { result: string; patternCode: string; predictedDozens: Dozen[] } | null {
  if (last6.length < 6) return null;
  const [n1, n2, n3, n4, n5, n6] = last6;

  // BEEM
  if (isD1(n6) && isD2(n5) && isD3(n4)) return { result: "1st and 3rd (beem)", patternCode: "beem", predictedDozens: [1, 3] };
  if (isD2(n6) && isD3(n5) && isD1(n4)) return { result: "1st and 2nd (beem)", patternCode: "beem", predictedDozens: [1, 2] };
  if (isD3(n6) && isD1(n5) && isD2(n4)) return { result: "2nd and 3rd (beem)", patternCode: "beem", predictedDozens: [2, 3] };
  if (isD1(n6) && isD3(n5) && isD2(n4)) return { result: "1st and 2nd (beem)", patternCode: "beem", predictedDozens: [1, 2] };
  if (isD2(n6) && isD1(n5) && isD3(n4)) return { result: "2nd and 3rd (beem)", patternCode: "beem", predictedDozens: [2, 3] };
  if (isD3(n6) && isD2(n5) && isD1(n4)) return { result: "1st and 3rd (beem)", patternCode: "beem", predictedDozens: [1, 3] };

  // new
  if (isD1(n6) && isD2(n5)) return { result: "1st and 2nd (new)", patternCode: "new", predictedDozens: [1, 2] };
  if (isD1(n6) && isD2(n5) && isD2(n4)) return { result: "1st and 2nd (new)", patternCode: "new", predictedDozens: [1, 2] };
  if (isD1(n6) && isD2(n5) && isD2(n4) && isD2(n3)) return { result: "1st and 2nd (new)", patternCode: "new", predictedDozens: [1, 2] };
  if (isD1(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2)) return { result: "1st and 2nd (new)", patternCode: "new", predictedDozens: [1, 2] };
  if (isD1(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2) && isD2(n1)) return { result: "1st and 2nd (new)", patternCode: "new", predictedDozens: [1, 2] };

  // i
  if (isD2(n6) && isD3(n5)) return { result: "2nd and 3rd (i)", patternCode: "i", predictedDozens: [2, 3] };
  if (isD2(n6) && isD3(n5) && isD3(n4)) return { result: "2nd and 3rd (i)", patternCode: "i", predictedDozens: [2, 3] };
  if (isD2(n6) && isD3(n5) && isD3(n4) && isD3(n3)) return { result: "2nd and 3rd (i)", patternCode: "i", predictedDozens: [2, 3] };
  if (isD2(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2)) return { result: "2nd and 3rd (i)", patternCode: "i", predictedDozens: [2, 3] };
  if (isD2(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2) && isD3(n1)) return { result: "2nd and 3rd (i)", patternCode: "i", predictedDozens: [2, 3] };

  // j
  if (isD1(n6) && isD3(n5)) return { result: "1st and 3rd (j)", patternCode: "j", predictedDozens: [1, 3] };
  if (isD1(n6) && isD3(n5) && isD3(n4)) return { result: "1st and 3rd (j)", patternCode: "j", predictedDozens: [1, 3] };
  if (isD1(n6) && isD3(n5) && isD3(n4) && isD3(n3)) return { result: "1st and 3rd (j)", patternCode: "j", predictedDozens: [1, 3] };
  if (isD1(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2)) return { result: "1st and 3rd (j)", patternCode: "j", predictedDozens: [1, 3] };
  if (isD1(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2) && isD3(n1)) return { result: "1st and 3rd (j)", patternCode: "j", predictedDozens: [1, 3] };

  // k
  if (isD3(n6) && isD2(n5)) return { result: "2nd and 3rd (k)", patternCode: "k", predictedDozens: [2, 3] };
  if (isD3(n6) && isD2(n5) && isD2(n4)) return { result: "2nd and 3rd (k)", patternCode: "k", predictedDozens: [2, 3] };
  if (isD3(n6) && isD2(n5) && isD2(n4) && isD2(n3)) return { result: "2nd and 3rd (k)", patternCode: "k", predictedDozens: [2, 3] };
  if (isD3(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2)) return { result: "2nd and 3rd (k)", patternCode: "k", predictedDozens: [2, 3] };
  if (isD3(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2) && isD2(n1)) return { result: "2nd and 3rd (k)", patternCode: "k", predictedDozens: [2, 3] };

  // ll
  if (isD3(n6) && isD1(n5)) return { result: "1st and 3rd (ll)", patternCode: "ll", predictedDozens: [1, 3] };
  if (isD3(n6) && isD1(n5) && isD1(n4)) return { result: "1st and 3rd (ll)", patternCode: "ll", predictedDozens: [1, 3] };
  if (isD3(n6) && isD1(n5) && isD1(n4) && isD1(n3)) return { result: "1st and 3rd (ll)", patternCode: "ll", predictedDozens: [1, 3] };
  if (isD3(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2)) return { result: "1st and 3rd (ll)", patternCode: "ll", predictedDozens: [1, 3] };
  if (isD3(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2) && isD1(n1)) return { result: "1st and 3rd (ll)", patternCode: "ll", predictedDozens: [1, 3] };

  // m
  if (isD2(n6) && isD1(n5)) return { result: "1st and 2nd (m)", patternCode: "m", predictedDozens: [1, 2] };
  if (isD2(n6) && isD1(n5) && isD1(n4)) return { result: "1st and 2nd (m)", patternCode: "m", predictedDozens: [1, 2] };
  if (isD2(n6) && isD1(n5) && isD1(n4) && isD1(n3)) return { result: "1st and 2nd (m)", patternCode: "m", predictedDozens: [1, 2] };
  if (isD2(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2)) return { result: "1st and 2nd (m)", patternCode: "m", predictedDozens: [1, 2] };
  if (isD2(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2) && isD1(n1)) return { result: "1st and 2nd (m)", patternCode: "m", predictedDozens: [1, 2] };

  // n
  if (isD1(n6) && isD1(n5) && isD2(n4)) return { result: "1st and 2nd (n)", patternCode: "n", predictedDozens: [1, 2] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD2(n3)) return { result: "1st and 2nd (n)", patternCode: "n", predictedDozens: [1, 2] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD2(n2)) return { result: "1st and 2nd (n)", patternCode: "n", predictedDozens: [1, 2] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2) && isD2(n1)) return { result: "1st and 2nd (n)", patternCode: "n", predictedDozens: [1, 2] };

  // o
  if (isD2(n6) && isD2(n5) && isD3(n4)) return { result: "2nd and 3rd (o)", patternCode: "o", predictedDozens: [2, 3] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD3(n3)) return { result: "2nd and 3rd (o)", patternCode: "o", predictedDozens: [2, 3] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD3(n2)) return { result: "2nd and 3rd (o)", patternCode: "o", predictedDozens: [2, 3] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2) && isD3(n1)) return { result: "2nd and 3rd (o)", patternCode: "o", predictedDozens: [2, 3] };

  // p
  if (isD1(n6) && isD1(n5) && isD3(n4)) return { result: "1st and 3rd (p)", patternCode: "p", predictedDozens: [1, 3] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD3(n3)) return { result: "1st and 3rd (p)", patternCode: "p", predictedDozens: [1, 3] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD3(n2)) return { result: "1st and 3rd (p)", patternCode: "p", predictedDozens: [1, 3] };
  if (isD1(n6) && isD1(n5) && isD1(n4) && isD1(n3) && isD1(n2) && isD3(n1)) return { result: "1st and 3rd (p)", patternCode: "p", predictedDozens: [1, 3] };

  // q
  if (isD3(n6) && isD3(n5) && isD2(n4)) return { result: "2nd and 3rd (q)", patternCode: "q", predictedDozens: [2, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD2(n3)) return { result: "2nd and 3rd (q)", patternCode: "q", predictedDozens: [2, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD2(n2)) return { result: "2nd and 3rd (q)", patternCode: "q", predictedDozens: [2, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2) && isD2(n1)) return { result: "2nd and 3rd (q)", patternCode: "q", predictedDozens: [2, 3] };

  // r
  if (isD3(n6) && isD3(n5) && isD1(n4)) return { result: "1st and 3rd (r)", patternCode: "r", predictedDozens: [1, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD1(n3)) return { result: "1st and 3rd (r)", patternCode: "r", predictedDozens: [1, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD1(n2)) return { result: "1st and 3rd (r)", patternCode: "r", predictedDozens: [1, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4) && isD3(n3) && isD3(n2) && isD1(n1)) return { result: "1st and 3rd (r)", patternCode: "r", predictedDozens: [1, 3] };

  // s
  if (isD2(n6) && isD2(n5) && isD1(n4)) return { result: "1st and 2nd (s)", patternCode: "s", predictedDozens: [1, 2] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD1(n3)) return { result: "1st and 2nd (s)", patternCode: "s", predictedDozens: [1, 2] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD1(n2)) return { result: "1st and 2nd (s)", patternCode: "s", predictedDozens: [1, 2] };
  if (isD2(n6) && isD2(n5) && isD2(n4) && isD2(n3) && isD2(n2) && isD1(n1)) return { result: "1st and 2nd (s)", patternCode: "s", predictedDozens: [1, 2] };

  // SAME DOZEN REPEAT (was "wait")
  if (isD1(n6) && isD1(n5) && isD1(n4)) return { result: "2nd and 3rd (same-D1)", patternCode: "same_d1", predictedDozens: [2, 3] };
  if (isD2(n6) && isD2(n5) && isD2(n4)) return { result: "1st and 3rd (same-D2)", patternCode: "same_d2", predictedDozens: [1, 3] };
  if (isD3(n6) && isD3(n5) && isD3(n4)) return { result: "1st and 2nd (same-D3)", patternCode: "same_d3", predictedDozens: [1, 2] };

  return { result: "wait", patternCode: "wait", predictedDozens: [] };
}

// ============================================
// ZUSTAND STORE
// ============================================

export const useRouletteStore = create<RouletteState>((set, get) => ({
  history: [],
  historyEntries: [],
  uniqueIdCounter: 1,
  currentPrediction: null,
  analysis: null,
  winRateStats: { totalBets: 0, totalWins: 0, winRate: 0, last10WinRate: 0, recentStreak: '-' as const, streakLength: 0 },
  bankroll: 1000,
  startingBankroll: 1000,
  activePrediction: null,
  theme: 'light',

  botMode: true,
  botAutoConfirm: true,
  sessions: [],
  currentSessionId: null,
  isLoadingSession: false,
  isSavingSession: false,

  addSpin: (number: number) => {
    const state = get();
    const dozen = getDozen(number);
    const newHistory = [number, ...state.history];
    let newEntries = [...state.historyEntries];
    let newBankroll = state.bankroll;
    let newUniqueId = state.uniqueIdCounter;

    // ===== VERIFY ACTIVE PREDICTION =====
    if (state.activePrediction) {
      const lastEntryIdx = newEntries.findIndex(
        e => e.uniqueId === state.activePrediction!.uniqueId
      );

      if (lastEntryIdx !== -1) {
        const entry = newEntries[lastEntryIdx];
        const isCorrect = dozen !== 0 && state.activePrediction.predictedDozens.includes(dozen as Dozen);
        const totalChange = isCorrect ? 1 : -2;
        const prevTotal = lastEntryIdx > 0 ? newEntries[lastEntryIdx - 1].totalNumber : 0;
        const newTotal = prevTotal + totalChange;

        const nextLast6 = [...newHistory].slice(0, 6).reverse();
        const nextPattern = detectPatternLocal(nextLast6);
        const patternLabel = nextPattern && nextPattern.patternCode !== 'wait'
          ? nextPattern.result
          : entry.result;

        newEntries[lastEntryIdx] = {
          ...entry,
          nextNumber: number,
          nextDozen: dozen,
          isCorrect,
          totalNumber: newTotal,
          confirmedBy: entry.confirmedBy,
          explanation: isCorrect
            ? `✅ YES — ${number} (${dozen === 0 ? '0' : `${dozen}ডজন`}) মিলেছে ${patternLabel}`
            : `❌ NO — ${number} (${dozen === 0 ? '0' : `${dozen}ডজন`}) মেলেনি ${patternLabel}`,
        };

        // Recalculate all subsequent entries' totalNumber
        for (let i = lastEntryIdx + 1; i < newEntries.length; i++) {
          const prev = newEntries[i - 1];
          const curr = newEntries[i];
          if (curr.isCorrect !== null) {
            const change = curr.isCorrect ? 1 : -2;
            newEntries[i] = { ...curr, totalNumber: prev.totalNumber + change };
          } else {
            newEntries[i] = { ...curr, totalNumber: prev.totalNumber };
          }
        }

        if (isCorrect) newBankroll += 20;
        else newBankroll -= 10;
      }
    }

    // ===== DETECT NEW PATTERN & ADD ENTRY (with correction) =====
    if (newHistory.length >= 6) {
      const last6Reversed = [...newHistory].slice(0, 6).reverse();
      const rawPattern = detectPatternLocal(last6Reversed);

      if (rawPattern && rawPattern.patternCode !== 'wait') {
        // ===== APPLY SMART CORRECTION =====
        const correctionMap = computeCorrectionMap(newEntries);
        const correctedPattern = applyCorrection(rawPattern as PatternResult, correctionMap);

        const prevTotal = newEntries.length > 0 ? newEntries[newEntries.length - 1].totalNumber : 0;

        newEntries.push({
          uniqueId: newUniqueId,
          result: correctedPattern.result,
          patternCode: correctedPattern.patternCode,
          triggerNumber: number,
          predictedDozens: correctedPattern.predictedDozens,
          nextNumber: null,
          nextDozen: null,
          isCorrect: null,
          totalNumber: prevTotal,
          explanation: '',
          confirmedBy: null,
          confidence: null,
          correctedFrom: correctedPattern.isCorrected ? [...(rawPattern.predictedDozens)] : null,
        });

        newUniqueId++;
      }
    }

    const prediction = generateMasterPrediction(newHistory, newEntries);

    // Store confidence in the newly created entry
    if (prediction && newEntries.length > 0) {
      const lastEntry = newEntries[newEntries.length - 1];
      if (lastEntry.confidence === null || lastEntry.confidence === undefined) {
        newEntries[newEntries.length - 1] = {
          ...lastEntry,
          confidence: prediction.confidence,
        };
      }
    }

    const analysis = analyzeHistory(newHistory);
    const winRateStats = calculateWinRate(newEntries);

    // ===== BOT AUTO-CONFIRM: uses CORRECTED dozens =====
    let finalActivePrediction: { predictedDozens: Dozen[]; uniqueId: number } | null = null;
    if (get().botMode && get().botAutoConfirm && prediction && prediction.action === 'BET') {
      if (prediction.confidence >= 76 && prediction.confidence <= 95) {
        if (newEntries.length > 0 && newEntries[newEntries.length - 1].confirmedBy === null) {
          newEntries[newEntries.length - 1] = {
            ...newEntries[newEntries.length - 1],
            confirmedBy: 'bot' as const,
          };
        }
        // Use the CORRECTED recommended dozens from the master prediction
        finalActivePrediction = {
          predictedDozens: prediction.recommendedDozens,
          uniqueId: newUniqueId - 1,
        };
      }
    }

    set({
      history: newHistory,
      historyEntries: newEntries,
      uniqueIdCounter: newUniqueId,
      currentPrediction: prediction,
      analysis,
      winRateStats,
      bankroll: newBankroll,
      activePrediction: finalActivePrediction,
    });
  },

  addMultipleSpins: (numbers: number[]) => {
    for (let i = 0; i < numbers.length; i++) {
      get().addSpin(numbers[i]);
    }
  },

  undoLastSpin: () => {
    const state = get();
    if (state.history.length === 0) return;
    const removedNumber = state.history[0];
    const newHistory = state.history.slice(1);
    let newEntries = [...state.historyEntries];
    let idAdjust = 0;

    if (newEntries.length > 0 && newEntries[newEntries.length - 1].triggerNumber === removedNumber && newEntries[newEntries.length - 1].isCorrect === null) {
      newEntries = newEntries.slice(0, -1);
      idAdjust = 1;
    }

    if (newEntries.length > 0) {
      const last = newEntries[newEntries.length - 1];
      if (last.nextNumber !== null) {
        const prevTotal = newEntries.length > 1 ? newEntries[newEntries.length - 2].totalNumber : 0;
        newEntries[newEntries.length - 1] = {
          ...last,
          nextNumber: null,
          nextDozen: null,
          isCorrect: null,
          totalNumber: prevTotal,
          explanation: '',
          confirmedBy: null,
        };
      }
    }

    for (let i = 0; i < newEntries.length; i++) {
      if (newEntries[i].isCorrect !== null) {
        const prevTotal = i > 0 ? newEntries[i - 1].totalNumber : 0;
        const change = newEntries[i].isCorrect ? 1 : -2;
        newEntries[i] = { ...newEntries[i], totalNumber: prevTotal + change };
      } else if (i > 0) {
        newEntries[i] = { ...newEntries[i], totalNumber: newEntries[i - 1].totalNumber };
      } else {
        newEntries[i] = { ...newEntries[i], totalNumber: 0 };
      }
    }

    const prediction = generateMasterPrediction(newHistory, newEntries);
    const analysis = analyzeHistory(newHistory);
    const winRateStats = calculateWinRate(newEntries);

    set({
      history: newHistory,
      historyEntries: newEntries,
      uniqueIdCounter: Math.max(1, state.uniqueIdCounter - idAdjust),
      currentPrediction: prediction,
      analysis,
      winRateStats,
      activePrediction: null,
    });
  },

  clearAll: () => {
    set({
      history: [],
      historyEntries: [],
      uniqueIdCounter: 1,
      currentPrediction: null,
      analysis: null,
      winRateStats: { totalBets: 0, totalWins: 0, winRate: 0, last10WinRate: 0, recentStreak: '-' as const, streakLength: 0 },
      bankroll: get().startingBankroll,
      activePrediction: null,
      currentSessionId: null,
    });
  },

  confirmBet: (by: 'bot' | 'human') => {
    const state = get();
    if (state.currentPrediction && state.currentPrediction.action === 'BET') {
      set({
        activePrediction: {
          predictedDozens: state.currentPrediction.recommendedDozens,
          uniqueId: state.uniqueIdCounter - 1,
        },
      });
      const entries = [...state.historyEntries];
      const lastEntry = entries[entries.length - 1];
      if (lastEntry && lastEntry.confirmedBy === null) {
        entries[entries.length - 1] = {
          ...lastEntry,
          confirmedBy: by,
          confidence: state.currentPrediction.confidence,
        };
        set({ historyEntries: entries });
      }
    }
  },

  toggleTheme: () => {
    const state = get();
    set({ theme: state.theme === 'dark' ? 'light' : 'dark' });
  },

  setBotMode: (enabled: boolean) => {
    set({ botMode: enabled });
  },

  setBotAutoConfirm: (enabled: boolean) => {
    set({ botAutoConfirm: enabled });
  },

  saveSession: async (name?: string) => {
    const state = get();
    if (state.isSavingSession) return false;

    set({ isSavingSession: true });

    try {
      const sessionName = name || `সেশন ${new Date().toLocaleDateString('bn-BD')} ${new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}`;

      const body: Record<string, unknown> = {
        session_name: sessionName,
        history: state.history,
        history_entries: state.historyEntries,
        bankroll: state.bankroll,
        starting_bankroll: state.startingBankroll,
        unique_id_counter: state.uniqueIdCounter,
        win_rate_stats: state.winRateStats,
        total_spins: state.history.length,
      };

      if (state.currentSessionId) {
        body.id = state.currentSessionId;
      }

      console.log('[saveSession] Saving session:', state.currentSessionId ? `update ${state.currentSessionId}` : 'new', '| history:', state.history.length, '| entries:', state.historyEntries.length);

      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        console.error('[saveSession] HTTP error:', res.status);
        return false;
      }

      const data = await res.json();
      console.log('[saveSession] Response:', data.data ? 'success' : 'failed');

      if (data.data) {
        set({ currentSessionId: data.data.id });
        await get().loadSessions();
        return true;
      }
      if (data.error) {
        console.error('[saveSession] API error:', data.error);
      }
      return false;
    } catch (error) {
      console.error('[saveSession] Exception:', error);
      return false;
    } finally {
      set({ isSavingSession: false });
    }
  },

  loadSessions: async () => {
    try {
      const res = await fetch('/api/sessions');
      const data = await res.json();
      set({ sessions: data.data || [] });
    } catch (error) {
      console.error('Load sessions error:', error);
    }
  },

  loadSession: async (id: string) => {
    set({ isLoadingSession: true });
    try {
      console.log('[loadSession] Fetching session:', id);
      const res = await fetch(`/api/sessions/${id}`);
      if (!res.ok) {
        console.error('[loadSession] HTTP error:', res.status, res.statusText);
        return false;
      }
      const json = await res.json();
      console.log('[loadSession] Response keys:', Object.keys(json.data || {}));

      const s = json.data;
      if (!s) {
        console.error('[loadSession] No data.data in response');
        return false;
      }

      // Parse history
      let history: number[] = [];
      if (Array.isArray(s.history)) {
        history = s.history.map(Number);
      } else if (typeof s.history === 'string') {
        try { history = JSON.parse(s.history).map(Number); } catch (e) { console.error('[loadSession] History parse error:', e); }
      }

      // Parse history_entries
      const parseEntries = (raw: unknown): HistoryEntry[] => {
        if (!Array.isArray(raw)) return [];
        return raw.map((e: Record<string, unknown>) => ({
          uniqueId: Number(e.uniqueId) || 0,
          result: String(e.result || ''),
          patternCode: String(e.patternCode || ''),
          triggerNumber: Number(e.triggerNumber) || 0,
          predictedDozens: Array.isArray(e.predictedDozens) ? (e.predictedDozens as number[]).filter((d: number) => d === 1 || d === 2 || d === 3) : [],
          nextNumber: e.nextNumber != null ? Number(e.nextNumber) : null,
          nextDozen: e.nextDozen != null ? Number(e.nextDozen) as Dozen | 0 : null,
          isCorrect: e.isCorrect != null ? Boolean(e.isCorrect) : null,
          totalNumber: Number(e.totalNumber) || 0,
          explanation: String(e.explanation || ''),
          confirmedBy: (e.confirmedBy === 'bot' || e.confirmedBy === 'human') ? e.confirmedBy as 'bot' | 'human' : null,
          confidence: e.confidence != null ? Number(e.confidence) : null,
          correctedFrom: Array.isArray(e.correctedFrom) ? (e.correctedFrom as number[]).filter((d: number) => d === 1 || d === 2 || d === 3) as Dozen[] : null,
        }));
      };

      let historyEntries: HistoryEntry[] = [];
      const rawEntries = s.history_entries || s.historyEntries;
      if (Array.isArray(rawEntries)) {
        historyEntries = parseEntries(rawEntries);
      } else if (typeof rawEntries === 'string') {
        try { historyEntries = parseEntries(JSON.parse(rawEntries)); } catch (e) { console.error('[loadSession] Entries parse error:', e); }
      }

      console.log('[loadSession] Parsed - history:', history.length, '| entries:', historyEntries.length);

      const prediction = generateMasterPrediction(history, historyEntries);
      const analysis = analyzeHistory(history);
      const winRateStats = calculateWinRate(historyEntries);

      // Restore active prediction if last entry was confirmed but not yet resolved
      let activePrediction: { predictedDozens: Dozen[]; uniqueId: number } | null = null;
      if (historyEntries.length > 0) {
        const lastEntry = historyEntries[historyEntries.length - 1];
        if (lastEntry.isCorrect === null && lastEntry.confirmedBy !== null && lastEntry.predictedDozens.length > 0) {
          activePrediction = {
            predictedDozens: lastEntry.predictedDozens as Dozen[],
            uniqueId: lastEntry.uniqueId,
          };
        }
      }

      set({
        history,
        historyEntries,
        uniqueIdCounter: Number(s.unique_id_counter ?? s.uniqueIdCounter) || (historyEntries.length > 0 ? historyEntries[historyEntries.length - 1].uniqueId + 1 : 1),
        currentPrediction: prediction,
        analysis,
        winRateStats,
        bankroll: Number(s.bankroll) || 1000,
        startingBankroll: Number(s.starting_bankroll ?? s.startingBankroll) || 1000,
        activePrediction,
        currentSessionId: id,
      });

      console.log('[loadSession] State restored | activePrediction:', activePrediction ? 'yes' : 'no');
      return true;
    } catch (error) {
      console.error('[loadSession] Exception:', error);
      return false;
    } finally {
      set({ isLoadingSession: false });
    }
  },

  deleteSession: async (id: string) => {
    try {
      const res = await fetch(`/api/sessions?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        await get().loadSessions();
        const state = get();
        if (state.currentSessionId === id) {
          set({ currentSessionId: null });
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error('Delete session error:', error);
      return false;
    }
  },

  setCurrentSessionId: (id: string | null) => {
    set({ currentSessionId: id });
  },
}));
