/** A stylesheet as text (Vite; other bundlers need a raw loader for `?inline`). */
declare module "*.css?inline" {
  const css: string;
  export default css;
}
