import { afterEach, expect, it, vi } from "vitest";
import { deconnecter } from "./auth";
import { supabase } from "./supabase";

afterEach(() => vi.restoreAllMocks());

it("se déconnecter ne ferme que la session de ce navigateur, pas New Algeria ni les autres appareils", async () => {
  const signOut = vi.spyOn(supabase.auth, "signOut").mockResolvedValue({ error: null });
  await deconnecter();
  expect(signOut.mock.calls).toEqual([[{ scope: "local" }]]);
});

it("une déconnexion refusée est signalée", async () => {
  vi.spyOn(supabase.auth, "signOut").mockResolvedValue({ error: new Error("réseau") } as never);
  await expect(deconnecter()).rejects.toThrow("réseau");
});
