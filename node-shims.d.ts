// أنواع دنيا لوحدات Node المستعملة في vite.config.ts وحده، حتى لا نضيف
// @types/node كاملة من أجل ثلاثة استيرادات في ملف الإعداد.
declare module 'node:crypto' {
  export function createHash(algorithm: string): {
    update(data: string): { digest(encoding: string): string };
  };
}
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: string): string;
  export function writeFileSync(path: string, data: string): void;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
}
