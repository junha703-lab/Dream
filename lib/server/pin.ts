// PIN 해시와 세션 토큰. PIN 원문은 저장하지 않는다.
import { createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number, options: { N: number; r: number; p: number }) => Promise<Buffer>;
const PARAMS = { N: 16384, r: 8, p: 1 };

export function isFourDigitPin(pin: string): boolean {
  return /^[0-9]{4}$/.test(pin);
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pin, salt, 32, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(pin, Buffer.from(salt, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** 교사가 발급하는 임시 PIN(4자리, 너무 쉬운 숫자는 피함) */
export function randomPin(): string {
  for (;;) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    if (!/^(\d)\1{3}$/.test(pin) && !["0123", "1234", "2345", "3456", "4567", "5678", "6789", "9876", "4321"].includes(pin)) return pin;
  }
}

/**
 * 첫 비밀번호(입장권): 학급코드가 "601"처럼 학년+반 두 자리면 학년·반·번호 두 자리로 만든다(601의 1번 → 6101).
 * 외우기 쉬운 대신 처음 로그인할 때 학생이 꼭 자기 PIN으로 바꾼다. 다른 모양의 학급코드는 무작위로 준다.
 */
export function firstPin(classCode: string, studentNumber: number): string {
  const m = /^(\d)0(\d)$/.exec(classCode);
  if (!m || !Number.isInteger(studentNumber) || studentNumber < 1 || studentNumber > 99) return randomPin();
  return `${m[1]}${m[2]}${String(studentNumber).padStart(2, "0")}`;
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
