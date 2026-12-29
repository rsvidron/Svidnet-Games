import Spinner from "@/components/spinner";

export default function DashboardLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div>
        <div className="h-7 w-32 bg-bg-raised rounded" />
        <div className="h-4 w-80 bg-bg-raised/80 rounded mt-2" />
        <div className="flex gap-2 mt-4">
          <div className="h-8 w-24 bg-bg-raised rounded-xl" />
          <div className="h-8 w-28 bg-bg-raised rounded-xl" />
        </div>
      </div>

      <div className="lg:grid lg:gap-x-10 lg:gap-y-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="card p-4 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <div className="h-4 w-20 bg-bg-raised rounded" />
            <Spinner size="xs" />
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <li
                key={i}
                className="h-20 rounded-2xl bg-bg-raised ring-1 ring-border"
              />
            ))}
          </ul>
        </section>
        <aside className="hidden lg:block">
          <div className="card p-4 h-80 bg-bg-raised" />
        </aside>
      </div>
    </div>
  );
}
