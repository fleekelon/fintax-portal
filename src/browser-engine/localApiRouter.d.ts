import type { LocalApiTransport } from '../vendor/fintax/workbench-ui';

export interface LocalApiRouter extends LocalApiTransport {
  warmup: () => Promise<{ ok: boolean; ready: boolean }>;
  onExternalReset: (listener: () => void) => () => void;
  dispose: () => void;
}

export interface LocalApiRouterOptions {
  workerFactory?: () => Worker;
  onExternalReset?: () => void;
}

export declare function createLocalApiRouter(options?: LocalApiRouterOptions): LocalApiRouter;
