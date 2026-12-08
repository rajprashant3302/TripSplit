import { SkeletonCard } from "@/components/ui-kit";

export default function RootLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
      <SkeletonCard variant="card" />
      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonCard variant="stat" />
        <SkeletonCard variant="stat" />
        <SkeletonCard variant="stat" />
      </div>
      <SkeletonCard variant="row" />
    </div>
  );
}
