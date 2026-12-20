import { randomBytes } from "node:crypto";
export const getRandomBytesAsync = async (length: number) => new Uint8Array(randomBytes(length));
