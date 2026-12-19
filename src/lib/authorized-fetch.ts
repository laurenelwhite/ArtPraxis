"use client";

import { GENERATION_BUDGETS, withTimeout } from "@/lib/generation-budgets";
import { auth } from "@/lib/firebase";

async function idToken(forceRefresh: boolean): Promise<string> {
  await withTimeout(auth.authStateReady(), GENERATION_BUDGETS.authMs, "Sign-in verification took too long.");
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in again to continue.");
  return withTimeout(user.getIdToken(forceRefresh), GENERATION_BUDGETS.authMs, "Sign-in verification took too long.");
}

/**
 * fetch() for ArtPraxis API routes, authenticated with the signed-in user's
 * Firebase ID token. Retries once with a refreshed token on 401.
 */
export async function authorizedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const send = async (forceRefresh: boolean) => {
    const headers = new Headers(init.headers);
    init.signal?.throwIfAborted();
    headers.set("Authorization", `Bearer ${await idToken(forceRefresh)}`);
    init.signal?.throwIfAborted();
    return fetch(input, { ...init, headers });
  };
  const first = await send(false);
  if (first.status !== 401) return first;
  await first.body?.cancel().catch(() => {});
  return send(true);
}
