import Link from "next/link";

export default function GuideHome() {
  return (
    <div>
      <h1 className="text-[34px] font-light tracking-[-0.03em] leading-[1.15]">
        Detect. Ask. Grant. Contain.
      </h1>
      <p className="mt-4 text-[16px] leading-[1.6] text-[#3d3a33] max-w-[560px]">
        Cinder is consent-first incident response. We watch public breaches, match them to what you
        protect, open a paid case, and only touch a machine after a signed grant.
      </p>
      <div className="mt-10 grid gap-6">
        <Link href="/guide/playbooks" className="block border border-[#d6d0c4] p-5 hover:border-[#161616]">
          <div className="text-[11px] uppercase tracking-[0.1em] text-[#7a7468]">Books</div>
          <div className="mt-2 text-[20px]">Playbooks</div>
          <p className="mt-2 text-[14px] text-[#5c574e]">
            Defensive steps after a key. No exploit paths. This is the library — not the control desk.
          </p>
        </Link>
      </div>
    </div>
  );
}
