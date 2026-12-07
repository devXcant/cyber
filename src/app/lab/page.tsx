import Link from "next/link";

export default function LabHome() {
  return (
    <div className="px-4 md:px-8 py-10 max-w-[720px]">
      <div className="text-[11px] uppercase tracking-[0.1em] text-[#c9a227]">Isolated lab</div>
      <h1 className="mt-2 text-[32px] font-light tracking-[-0.03em]">Not the production desk</h1>
      <p className="mt-4 text-[15px] text-[#9a9178] leading-[1.55]">
        Canary implant, one-time host key, imported JSON cases. Production grants and the Rust agent
        live on the main desk.
      </p>
      <div className="mt-8 grid gap-3">
        <Link href="/lab/host" className="border border-[#3a3424] px-4 py-4 hover:border-[#c9a227]">
          Host key
        </Link>
        <Link href="/lab/operator" className="border border-[#3a3424] px-4 py-4 hover:border-[#c9a227]">
          Operator graph + terminal
        </Link>
        <Link href="/lab/cases" className="border border-[#3a3424] px-4 py-4 hover:border-[#c9a227]">
          Imported JSON cases
        </Link>
      </div>
    </div>
  );
}
