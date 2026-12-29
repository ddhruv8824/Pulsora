import Link from "next/link";

export type Stop = { title: string; text: string; href: string; done: boolean };

const Y = [70, 44]; // stops alternate between low and high, in % of the map height

/** The way from website to customers, drawn as a route with a "You are here" pin. */
export function JourneyMap({ stops }: { stops: Stop[] }) {
  const open = stops.findIndex((s) => !s.done);
  const here = open === -1 ? stops.length - 1 : open;
  const x = (i: number) => ((i + 0.5) / stops.length) * 100;
  const road = (to: number) =>
    stops.slice(0, to + 1).map((_, i) => {
      if (!i) return `M${x(0)} ${Y[0]}`;
      const mid = (x(i - 1) + x(i)) / 2;
      return `C${mid} ${Y[(i - 1) % 2]} ${mid} ${Y[i % 2]} ${x(i)} ${Y[i % 2]}`;
    }).join(" ");

  const dot = (s: Stop, i: number) => (
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-4 border-white text-sm font-bold shadow-sm ${s.done ? "bg-[#00b894] text-ink" : i === here ? "bg-[#ffc84a] text-ink" : "bg-[#dbe2ee] text-ink"}`}>
      {s.done ? "✓" : i + 1}
    </span>
  );
  const pin = <span className="whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">📍 You are here</span>;

  return (
    <>
      {/* Wide screens: a winding road */}
      <div className="relative hidden h-72 lg:block">
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" strokeLinecap="round">
          <path d={road(stops.length - 1)} stroke="#dbe2ee" strokeWidth="10" vectorEffect="non-scaling-stroke" />
          <path d={road(here)} stroke="#00b894" strokeWidth="10" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol>
          {stops.map((s, i) => (
            // Low stops carry their label below the road, high stops above it, so text never sits on the road.
            <li key={s.title} className="absolute w-40 -translate-x-1/2 text-center" style={{ left: `${x(i)}%`, ...(i % 2 ? { bottom: `calc(${100 - Y[1]}% - 20px)` } : { top: `calc(${Y[0]}% - 20px)` }) }}>
              {i === here && i % 2 === 0 && <span className="absolute -top-7 left-1/2 -translate-x-1/2">{pin}</span>}
              <Link href={s.href} className={`group flex items-center gap-1 ${i % 2 ? "flex-col-reverse" : "flex-col"}`}>
                {dot(s, i)}
                {i === here && i % 2 === 1 && pin}
                <span>
                  <span className="block text-sm font-semibold group-hover:underline">{s.title}</span>
                  <span className="block text-xs muted">{s.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      {/* Phones and tablets: the same route from top to bottom */}
      <ol className="lg:hidden">
        {stops.map((s, i) => (
          <li key={s.title} className="relative pb-4 last:pb-0">
            {i < stops.length - 1 && <span aria-hidden="true" className={`absolute left-[17px] top-5 h-full w-1.5 ${i < here ? "bg-[#00b894]" : "bg-[#dbe2ee]"}`} />}
            <Link href={s.href} className="relative flex items-center gap-3">
              {dot(s, i)}
              <span className="min-w-0"><span className="block text-sm font-semibold">{s.title}</span><span className="block text-xs muted">{s.text}</span></span>
              {i === here && <span className="ml-auto">{pin}</span>}
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
