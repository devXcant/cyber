const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function stamp(date = new Date()): string {
  const y = String(date.getUTCFullYear()).slice(2);
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}${m}`;
}

function rand(n = 4): string {
  let out = "";
  for (let i = 0; i < n; i += 1) {
    out += ALPHA[Math.floor(Math.random() * ALPHA.length)];
  }
  return out;
}

export function displayId(prefix: string, size = 4): string {
  return `${prefix}-${stamp()}-${rand(size)}`;
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || `org-${rand(6).toLowerCase()}`;
}
