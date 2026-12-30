/** Le strict nécessaire de Bun, pour vérifier les types sans dépendance de plus. */
declare module 'bun:sqlite' {
    export class Database {
        constructor(path: string);
        exec(sql: string): void;
        query(sql: string): { get(...p: unknown[]): any; all(...p: unknown[]): any[]; run(...p: unknown[]): { lastInsertRowid: number } };
    }
}
declare module 'bun:test' {
    export const test: (name: string, run: () => unknown) => void;
    export const expect: (value: unknown) => any;
    export const beforeEach: (run: () => unknown) => void;
}
declare const Bun: {
    serve(o: { port: number; hostname: string; idleTimeout?: number; maxRequestBodySize?: number; fetch(req: Request): Response | Promise<Response> }): { port: number; stop(now?: boolean): void };
    file(path: string): Blob;
    write(path: string, data: string | Uint8Array | ArrayBuffer): Promise<number>;
    CryptoHasher: new (name: 'sha1') => { update(s: string): { digest(as: 'hex'): string } };
    spawn(cmd: string[], o?: { stdout?: 'ignore'; stderr?: 'ignore' }): { exited: Promise<number> };
};
declare class HTMLRewriter {
    on(selector: string, handlers: {
        element?(el: { getAttribute(name: string): string | null }): void;
        text?(chunk: { text: string }): void;
    }): this;
    transform(res: Response): Response;
}
