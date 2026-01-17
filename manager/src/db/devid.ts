import { randomBytes } from 'crypto';

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/**
 * Generate a random device ID in lower-case base32 format (20 characters)
 */
export function generateDevid(): string {
  // 20 chars base32 = 100 bits = 12.5 bytes, round up to 13 bytes
  const bytes = randomBytes(13);
  let result = '';
  let bits = 0;
  let value = 0;

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;

    while (bits >= 5) {
      result += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    result += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return result.slice(0, 20);
}
