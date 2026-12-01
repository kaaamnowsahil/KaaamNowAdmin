/** Same AES-256-GCM envelope as the API: {"payload": base64(iv || ciphertext || tag)}. */

const ENCRYPT =
  import.meta.env.KAAAMNOW_API_DATA_ENCRYPT === 'true' &&
  Boolean(import.meta.env.KAAAMNOW_API_SECRET_KEY);

let keyPromise: Promise<CryptoKey> | null = null;

function key(): Promise<CryptoKey> {
  keyPromise ??= crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(import.meta.env.KAAAMNOW_API_SECRET_KEY))
    .then(digest => crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']));
  return keyPromise;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export function apiEncryptionEnabled(): boolean {
  return ENCRYPT;
}

export async function encryptJson(value: unknown): Promise<{ payload: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value ?? {}));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), plaintext));
  const packed = new Uint8Array(iv.length + cipher.length);
  packed.set(iv);
  packed.set(cipher, iv.length);
  return { payload: bytesToBase64(packed) };
}

export async function decryptPayload(payload: string): Promise<unknown> {
  const packed = base64ToBytes(payload);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: packed.slice(0, 12) },
    await key(),
    packed.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

export async function readApiJson(response: Response): Promise<unknown> {
  const raw = (await response.json().catch(() => null)) as { payload?: unknown } | null;
  const encrypted = (response.headers.get('x-encrypted') || '').toLowerCase() === 'true';
  if (encrypted && raw && typeof raw.payload === 'string') return decryptPayload(raw.payload);
  return raw;
}
