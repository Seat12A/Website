/* Sorts before account.js on purpose: serves the staff audit log (filters, pagination). See tools/mock/admin.js. */
import { audit } from './admin.js';
export default async function handle(ctx) { return ctx.me ? audit(ctx) : false; }
