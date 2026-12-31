'use client';

export function ProductCardSkeleton() {
  return (
    <div 
      className="bg-warm-surface border border-warm-border rounded-[20px] overflow-hidden flex flex-col h-full animate-pulse p-0 shadow-warm-sm"
      aria-label="Loading product..."
    >
      {/* Image Skeleton */}
      <div className="w-full aspect-square bg-warm-border/40 shrink-0" />

      {/* Content Skeleton */}
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        {/* Price & savings line skeleton */}
        <div className="flex min-h-6 items-baseline gap-1.5">
          <div className="h-5 w-16 rounded-md bg-warm-border/50" />
          <div className="h-3 w-12 rounded bg-warm-border/30" />
        </div>

        {/* Product Title skeleton (2 lines) */}
        <div className="space-y-1.5 py-1.5">
          <div className="h-3.5 w-full rounded bg-warm-border/40" />
          <div className="h-3.5 w-4/5 rounded bg-warm-border/30" />
        </div>

        {/* Unit line skeleton */}
        <div className="h-3 w-1/3 rounded bg-warm-border/30" />

        {/* Add to Cart button skeleton */}
        <div className="mt-auto pt-2">
          <div className="h-12 w-full rounded-warm-control bg-warm-border/50" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5 lg:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function GridSectionSkeleton() {
  return (
    <div className="py-1 animate-pulse">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="space-y-1.5">
          <div className="h-6 bg-warm-border/50 rounded-md w-48" />
          <div className="h-3.5 bg-warm-border/40 rounded w-32" />
        </div>
        <div className="h-9 w-9 rounded-full bg-warm-border/50" />
      </div>
      <ProductGridSkeleton count={9} />
    </div>
  );
}
