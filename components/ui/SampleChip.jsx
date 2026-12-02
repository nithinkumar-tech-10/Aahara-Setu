export function SampleChip({ label = "Sample data" }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-mint-soft text-emerald-deep text-[11px] font-medium border border-emerald-primary/20">
      {label}
    </span>
  );
}
