import { create } from 'zustand';

interface GoalChallengeUiState {
  selectedTierId: string | null;
  setSelectedTierId: (tierId: string | null) => void;
  howItWorksVisible: boolean;
  setHowItWorksVisible: (visible: boolean) => void;
  serverOffsetMs: number;
  setServerOffsetMs: (offset: number) => void;
}

export const useGoalChallengeStore = create<GoalChallengeUiState>((set) => ({
  selectedTierId: null,
  setSelectedTierId: (tierId) => set({ selectedTierId: tierId }),
  howItWorksVisible: false,
  setHowItWorksVisible: (visible) => set({ howItWorksVisible: visible }),
  serverOffsetMs: 0,
  setServerOffsetMs: (offset) => set({ serverOffsetMs: offset }),
}));
