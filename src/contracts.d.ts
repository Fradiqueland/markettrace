export type Decimal = string;
export type Nature = 'synthetic' | 'observed' | 'calculated' | 'estimated';
export type Availability = 'available' | 'unavailable' | 'error';
export type Family = 'market' | 'sentiment' | 'onchain';
export interface Window { start: string; end: string; meaning: 'snapshot' | 'rolling'; }
export interface Observation {
 id: string; assetId: string; chain: string; contract: string | null; native: boolean;
 provider: string; providerId: string; metric: string; family: Family;
 value: Decimal | null; unit: string; currency: string | null;
 sourceAt: string | null; collectedAt: string; window: Window;
 nature: Nature; availability: Availability; reason: string | null;
 method: string; methodVersion: string; datasetVersion: string; sourceRef: string;
 license: string; coverage: { included: number; excluded: number; reason: string | null };
 granularity: string | null; candleState: 'closed' | 'forming' | null;
}
export interface Point { at: string; value: Decimal | null; }
export interface Asset {
 id: string; name: string; symbol: string; chain: string; contract: string | null;
 native: boolean; category: 'native' | 'stablecoin' | 'experimental' | 'meme'; color: string;
 observations: Observation[]; history: Point[];
}
export interface Repository { list(): Asset[]; get(id: string): Asset | null; }
// Future integration ports: not instantiated or scheduled in V1.
export interface SnapshotStore { save(version: string, observations: Observation[]): Promise<void>; }
export interface Collector { collect(signal: AbortSignal): Promise<Observation[]>; }
export interface IdentityProvider { currentUser(): Promise<{id: string} | null>; }
