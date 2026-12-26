import { useContext } from 'react';
import { MapContext, type MapState } from './MapState.tsx';

export function useMap(): MapState {
  const state = useContext(MapContext);
  if (!state) throw new Error('useMap must be used inside MapProvider');
  return state;
}
