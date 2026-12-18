import { gcm } from '@noble/ciphers/aes';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';
import type { IncomeSource, MonthActual, Prefs, Profile, RecurringExpense, ScenarioItem, Transaction } from '../domain/types';

/** Uygulamadaki her şey: hesabı başka telefona taşımak ya da yeniden kurulumda geri yüklemek için. */
export interface AccountData {
  profile: Profile;
  incomes: IncomeSource[];
  recurring: RecurringExpense[];
  transactions: Transaction[];
  actuals: MonthActual[];
  scenario: ScenarioItem[];
  /** Uygulama ayarları (eski dosyalarda yok). */
  prefs?: Prefs;
}

interface Envelope { app: 'finans-takip'; v: 1; iter: number; salt: string; nonce: string; data: string }

const ITER = 30000;
export const MIN_PIN = 4;

/**
 * Hesap dosyası: PBKDF2-SHA256 ile PIN'den anahtar, AES-256-GCM ile şifreleme.
 * Kısa PIN yalnız meraklı göze karşı korur; dosyanın kendisi de gizli tutulmalı (depoya/APK'ya konmaz).
 */
export class BackupError extends Error {
  constructor(public reason: 'format' | 'pin') { super(reason); }
}

const keyOf = (pin: string, salt: Uint8Array, iter: number) => pbkdf2Async(sha256, utf8ToBytes(pin), salt, { c: iter, dkLen: 32 });

export async function encryptAccount(d: AccountData, pin: string, random: (n: number) => Uint8Array): Promise<string> {
  const salt = random(16), nonce = random(12);
  const data = gcm(await keyOf(pin, salt, ITER), nonce).encrypt(utf8ToBytes(JSON.stringify(d)));
  const e: Envelope = { app: 'finans-takip', v: 1, iter: ITER, salt: bytesToHex(salt), nonce: bytesToHex(nonce), data: bytesToHex(data) };
  return JSON.stringify(e);
}

export async function decryptAccount(text: string, pin: string): Promise<AccountData> {
  let e: Envelope;
  try { e = JSON.parse(text) as Envelope; } catch { throw new BackupError('format'); }
  if (e?.app !== 'finans-takip' || e.v !== 1 || typeof e.data !== 'string' || !(e.iter > 0 && e.iter <= 1_000_000)) throw new BackupError('format');
  let plain: Uint8Array;
  try { plain = gcm(await keyOf(pin, hexToBytes(e.salt), e.iter), hexToBytes(e.nonce)).decrypt(hexToBytes(e.data)); } catch { throw new BackupError('pin'); }
  const d = JSON.parse(new TextDecoder().decode(plain)) as AccountData;
  if (!d.profile || ![d.incomes, d.recurring, d.transactions, d.actuals, d.scenario].every(Array.isArray)) throw new BackupError('format');
  return d;
}
