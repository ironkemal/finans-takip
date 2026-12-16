import { tr, type TrKey } from './tr';

export function t(key: TrKey, vars: Record<string, string | number> = {}): string {
  return tr[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
