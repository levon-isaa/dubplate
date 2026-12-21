// Lets Node run the app's TypeScript engine directly: `node --import ./scripts/ts-hook.mjs scripts/engine-test.ts`.
// Metro resolves imports without an extension; this adds `.ts` the same way.
import { register } from 'node:module';

const hook = `
export async function resolve(spec, ctx, next) {
  try {
    return await next(spec, ctx);
  } catch (e) {
    if (spec.startsWith('.') && !/\\.[cm]?[jt]sx?$/.test(spec)) return next(spec + '.ts', ctx);
    throw e;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(hook));
