import type { ComponentType } from 'react';

export type LocalApiTransport = (path: string, options?: RequestInit & { timeout?: number }) => Promise<unknown>;
export interface FinTaxWorkbenchProps {
  lang?: string;
  ctx?: unknown;
  surface?: 'sidebar' | 'settings';
  externalResetNonce?: number;
}
export declare const FinTaxWorkbench: ComponentType<FinTaxWorkbenchProps>;
export declare function setLocalApiTransport(fn: LocalApiTransport | null): void;
export declare const CLIENT_VERSION: string;
export declare const COPY: Record<string, Record<string, string>>;
