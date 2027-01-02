import React, { createContext, useContext } from 'react';
import { PhysiqueEvolutionState, UserAthleteProfile } from '../types/fitness';
import { computePhysiqueEvolution, getDefaultAthleteProfile } from '../utils/storage';

export interface AthleteContextValue {
  profile: UserAthleteProfile;
  physique: PhysiqueEvolutionState;
  realPhysique: PhysiqueEvolutionState;
  onUpdateProfile: (next: UserAthleteProfile) => void;
  onOpenProfileModal: () => void;
}

const defaultProfile = getDefaultAthleteProfile();
const defaultPhysique = computePhysiqueEvolution([], defaultProfile, true);

export const AthleteContext = createContext<AthleteContextValue>({
  profile: defaultProfile,
  physique: defaultPhysique,
  realPhysique: defaultPhysique,
  onUpdateProfile: () => {},
  onOpenProfileModal: () => {},
});

export function useAthlete(): AthleteContextValue {
  return useContext(AthleteContext);
}
