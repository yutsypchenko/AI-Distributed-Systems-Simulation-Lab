export type Language = 'en' | 'ua';
export type NodeKind = 'api' | 'rabbit' | 'worker' | 'postgres';

export interface LabNode {
  id: string;
  kind: NodeKind;
  position: { x: number; y: number };
}

export interface LabConnection {
  id: string;
  source: string;
  target: string;
}

export interface CatalogItem {
  kind: NodeKind;
  name: string;
  description: string;
}

export interface CatalogGroup {
  label: string;
  items: CatalogItem[];
}

export interface SimulationResult {
  incoming: number;
  throughput: number;
  queueDepth: number;
  dropped: number;
  workerLoad: number;
  postgresLoad: number;
  labels: string[];
  queue: number[];
  processed: number[];
  worker: number[];
  postgres: number[];
}