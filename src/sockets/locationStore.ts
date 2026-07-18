import { Privacy } from '../types';

export interface LocationEntry {
  userId:    string;
  socketId:  string;
  lat:       number;
  lng:       number;
  firstName: string;
  age:       number;
  city:      string;
  privacy:   Privacy;
  updatedAt: number;
}

// Deliberately photo-less: live proximity pushes can't run the per-viewer
// photo gate, so they never carry photo URLs (see photoGateService)
export interface NearbyUser {
  id:        string;
  firstName: string;
  age:       number;
  city:      string;
  distance:  number; // metres
}

// userId → current position of every connected, located user
export const locationStore = new Map<string, LocationEntry>();
