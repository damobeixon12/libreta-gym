import { requireOptionalNativeModule } from 'expo';

/** iOS only (modules/rest-island). Missing or refused (Android, web, inside LiveContainer) → nothing happens. */
const native = requireOptionalNativeModule<{ start(startMs: number, limit: number): void; stop(): void }>('RestIsland');

export const showIsland = (startMs: number, limit: number) => native?.start(startMs, limit);
export const hideIsland = () => native?.stop();
