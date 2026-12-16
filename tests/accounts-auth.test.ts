import { afterEach, describe, expect, it } from "vitest";
import { authenticateAccount, registerAccount, rememberGoogleAccount, setAccountsIo } from "../src/server/accounts";

const files = new Map<string, string>();

function useMemory() {
  (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot = "E:/iris-auth-test";
  setAccountsIo({
    read: async (path) => {
      const body = files.get(path);
      if (body == null) throw new Error("absent");
      return body;
    },
    write: async (path, body) => {
      files.set(path, body);
    },
  });
}

afterEach(() => {
  files.clear();
});

describe("comptes", () => {
  it("refuse une inscription si l'adresse existe déjà, y compris pour un compte Google", async () => {
    useMemory();
    await rememberGoogleAccount("  CAMILLE@iris-intendance.fr ", "Camille Le Gall");
    const again = await registerAccount("Camille Le Gall", "camille@iris-intendance.fr", "Iris-Client-2026!");
    expect(again.ok).toBe(false);
    if (!again.ok) {
      expect(again.code).toBe("EMAIL_TAKEN");
      expect(again.message).toContain("Connectez-vous");
    }
    const login = await authenticateAccount("camille@iris-intendance.fr", "Iris-Client-2026!");
    expect(login.ok).toBe(false);
    if (!login.ok) expect(login.code).toBe("GOOGLE");
  });

  it("refuse un mot de passe incorrect sans préciser si l'adresse existe", async () => {
    useMemory();
    const created = await registerAccount("Iris Admin", "admin@iris-intendance.fr", "Iris-Admin-2026!");
    expect(created.ok).toBe(true);
    const login = await authenticateAccount(" Admin@iris-intendance.fr ", "mauvais-mot");
    const missing = await authenticateAccount("personne@iris-intendance.fr", "Iris-Admin-2026!");
    expect(login.ok).toBe(false);
    expect(missing.ok).toBe(false);
    if (!login.ok && !missing.ok) {
      expect(login.code).toBe("INVALID");
      expect(missing.message).toBe(login.message);
    }
  });
});
