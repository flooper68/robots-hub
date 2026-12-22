/** The little of Cloudflare's runtime that worker.ts uses. Its own types would replace the browser's in the whole app. */
interface DurableObjectNamespace<T> { getByName(name: string): { [K in keyof T]: T[K] } }
interface DurableObjectState {
  storage: {
    kv: { get<T>(key: string): T | undefined; put(key: string, value: unknown): void };
    getAlarm(): Promise<number | null>; setAlarm(at: number): Promise<void>; deleteAlarm(): Promise<void>; deleteAll(): Promise<void>;
  };
}
declare module "cloudflare:workers" { export class DurableObject { protected ctx: DurableObjectState; constructor(ctx: DurableObjectState, env: unknown) } }
