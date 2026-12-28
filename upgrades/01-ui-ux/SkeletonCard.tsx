/**
 * اسکلتون لودینگ برای کارت محصول
 */
export function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-100 dark:border-zinc-800 overflow-hidden animate-pulse">
      <div className="aspect-square bg-zinc-100 dark:bg-zinc-800" />
      <div className="p-4 space-y-3">
        <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-1/3" />
        <div className="h-4 bg-zinc-100 dark:bg-zinc-800 rounded w-3/4" />
        <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-full" />
        <div className="h-3 bg-zinc-100 dark:bg-zinc-800 rounded w-2/3" />
        <div className="flex justify-between items-center pt-2">
          <div className="h-5 bg-zinc-100 dark:bg-zinc-800 rounded w-1/3" />
          <div className="h-9 w-20 bg-zinc-100 dark:bg-zinc-800 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}
