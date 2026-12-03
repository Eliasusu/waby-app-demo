import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

/** Reglas de Firestore contra el emulador: `pnpm test:rules` (necesita Java). */
let env: RulesTestEnvironment;
const ELIAS = { uid: 'elias', email: 'elias@example.com', email_verified: true };
const OTRO = { uid: 'otro', email: 'otro@example.com', email_verified: true };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-waby',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'config/acceso'), { emails: [ELIAS.email] }));
});

const as = (u: typeof ELIAS) => env.authenticatedContext(u.uid, { email: u.email, email_verified: u.email_verified }).firestore();

describe('firestore.rules', () => {
  it('el usuario permitido lee y escribe lo suyo', async () => {
    const db = as(ELIAS);
    await assertSucceeds(getDoc(doc(db, 'users/elias')));
    await assertSucceeds(setDoc(doc(db, 'users/elias/logs/base_s1_A-lun'), { week: 1 }));
    await assertSucceeds(setDoc(doc(db, 'users/elias/body/2026-12-03'), { peso: 70 }));
  });

  it('no puede escribir colecciones que no existen ni datos de otro', async () => {
    const db = as(ELIAS);
    await assertFails(setDoc(doc(db, 'users/elias/otra/x'), { a: 1 }));
    await assertFails(getDoc(doc(db, 'users/otro')));
  });

  it('alguien fuera de la lista no entra ni a su propio documento', async () => {
    const db = as(OTRO);
    await assertFails(getDoc(doc(db, 'users/otro')));
    await assertFails(setDoc(doc(db, 'users/otro/logs/x'), { a: 1 }));
  });

  it('nadie lee config/acceso ni entra sin login', async () => {
    await assertFails(getDoc(doc(as(ELIAS), 'config/acceso')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/elias')));
  });

  it('email sin verificar no entra', async () => {
    const db = env.authenticatedContext('elias', { email: ELIAS.email, email_verified: false }).firestore();
    await assertFails(getDoc(doc(db, 'users/elias')));
  });
});
