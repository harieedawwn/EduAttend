declare module '*.sql' {
  const text: string;
  export default text;
}
declare namespace Cloudflare {
  interface Env { DB: D1Database }
}
