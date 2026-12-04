import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Senhas das contas dos chars: AES-256-GCM com a chave de CREDENTIALS_KEY (nunca guardadas em texto puro).
 * O id do personagem entra como AAD, então uma senha copiada para outra linha do banco não abre.
 * Trocar CREDENTIALS_KEY depois torna as senhas salvas ilegíveis (é só salvar de novo).
 */
function key() {
  const secret = process.env.CREDENTIALS_KEY ?? (process.env.VERCEL ? undefined : "spliter-tibia-dev-only-key");
  if (!secret) {
    throw new Error(
      "CREDENTIALS_KEY não está configurada. Crie a variável na Vercel (Settings → Environment Variables) " +
        "com um texto aleatório longo e faça um novo deploy.",
    );
  }
  return createHash("sha256").update(`spliter-vault:${secret}`).digest();
}

export function encryptSecret(plain: string, characterId: number) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(`char:${characterId}`));
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}

export function decryptSecret(stored: string, characterId: number): string | null {
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    decipher.setAAD(Buffer.from(`char:${characterId}`));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null; // chave trocada ou dado corrompido
  }
}
