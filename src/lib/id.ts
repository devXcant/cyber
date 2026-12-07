const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function stamp(date = new Date()): string {
  const y = String(date.getUTCFullYear()).slice(2);
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}${m}`;
}

export function rand(n = 4): string {
  let out = "";
  for (let i = 0; i < n; i += 1) {
    out += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  }
  return out;
}

export function makeId(prefix: string, size = 4): string {
  return `${prefix}-${stamp()}-${rand(size)}`;
}

export function padIndex(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}
