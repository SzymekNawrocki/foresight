import { type AnalyzedEvent, Region, Topic } from "@foresight/shared";
import { useNavigate } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { EventCard } from "./EventCard.js";
import { matches, type StreamSearch, topicsOf } from "./filters.js";
import { TOPIC_LABEL } from "./labels.js";
import { useRecent } from "./pages.js";
import { LoadError, PageHeader, Section } from "./panel.js";
import { ThreadGrid, useThreads } from "./threads.js";
import { Button } from "./ui/button.js";
import { Dialog } from "./ui/dialog.js";
import { Loading } from "./ui/skeleton.js";
import { Toggle, ToggleGroup } from "./ui/toggle-group.js";
import { WorldMap } from "./WorldMap.js";

/** "1 Zdarzenie", "3 Zdarzenia", "5 Zdarzeń", "22 Zdarzenia". */
export function eventsCount(n: number): string {
  const lastTwo = n % 100;
  const last = n % 10;
  if (n === 1) return "1 Zdarzenie";
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} Zdarzenia`;
  return `${n} Zdarzeń`;
}

const zeros = <V,>(value: V) => Object.fromEntries(Region.options.map((r) => [r, value])) as Record<Region, V>;

/** Per Region: Events passing the Topic and Weight filters, and whether one of them is a Breakthrough. */
function mapCounts(events: readonly AnalyzedEvent[], filter: StreamSearch) {
  const counts = zeros(0);
  const breakthrough = zeros(false);
  for (const e of events) {
    if (!e.analysis || !matches(e, filter, true)) continue;
    for (const r of e.analysis.regions) {
      counts[r]++;
      if (e.analysis.weight === 3) breakthrough[r] = true;
    }
  }
  return { counts, breakthrough };
}

const WEIGHTS = [
  { value: "all", label: "Wszystkie" },
  { value: "2", label: "Istotne i wyżej" },
  { value: "3", label: "Przełomowe" },
] as const;

function Filters({ filter }: { filter: StreamSearch }) {
  const navigate = useNavigate({ from: "/stream" });
  const topics = topicsOf(filter.topic);
  // The phone's sheet renders a second copy of the filters, so ids must not be fixed strings.
  const id = useId();
  return (
    <div className="grid gap-3">
      <div className="grid gap-2">
        <span className="label" id={`${id}-topics`}>
          Tematy
        </span>
        <ToggleGroup
          multiple
          aria-labelledby={`${id}-topics`}
          value={topics}
          onValueChange={(value) => {
            const next = topicsOf(value.join(","));
            void navigate({ search: (prev: StreamSearch) => ({ ...prev, topic: next.length ? next.join(",") : undefined }) });
          }}
        >
          {Topic.options.map((t) => (
            <Toggle key={t} value={t}>
              {TOPIC_LABEL[t]}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      <div className="grid gap-2">
        <span className="label" id={`${id}-weight`}>
          Waga
        </span>
        <ToggleGroup
          aria-labelledby={`${id}-weight`}
          value={[filter.weight ? String(filter.weight) : "all"]}
          onValueChange={([value]) => {
            const weight = value === "2" ? 2 : value === "3" ? 3 : undefined;
            void navigate({ search: (prev: StreamSearch) => ({ ...prev, weight }) });
          }}
        >
          {WEIGHTS.map((w) => (
            <Toggle key={w.value} value={w.value}>
              {w.label}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
}

function RegionThreads({ region }: { region: Region }) {
  const threads = useThreads();
  const here = threads.data?.threads.filter((t) => !t.dormant && t.regions.includes(region)) ?? [];
  if (!threads.isSuccess || here.length === 0) return null;
  return (
    <Section title="Wątki w tym Regionie">
      <ThreadGrid threads={here} label="Wątki w tym Regionie" />
    </Section>
  );
}

/** How many filters are set: each Topic, the Region and the Weight count once. */
const activeFilters = (filter: StreamSearch) => topicsOf(filter.topic).length + (filter.region ? 1 : 0) + (filter.weight ? 1 : 0);

/**
 * Below md the map and the filters would push the Events a screen down, so they wait in a
 * bottom sheet; its button closes it with the number of Events the filters leave.
 */
function FilterSheet({ events, filter, shown }: { events: readonly AnalyzedEvent[]; filter: StreamSearch; shown: number }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate({ from: "/stream" });
  const active = activeFilters(filter);
  return (
    <Dialog
      variant="sheet"
      open={open}
      onOpenChange={setOpen}
      title="Filtry"
      description="Region, Tematy i Waga zawężają Strumień."
      trigger={
        <Button size="sm" variant={active ? "primary" : "outline"} aria-label={active ? `Filtry, ustawione: ${active}` : "Filtry"}>
          <SlidersHorizontal aria-hidden />
          Filtry
          {active > 0 && (
            <span aria-hidden className="data text-xs font-semibold">
              {active}
            </span>
          )}
        </Button>
      }
    >
      <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain">
        <WorldMap {...mapCounts(events, filter)} selected={filter.region} />
        <Filters filter={filter} />
        <div className="flex gap-2 border-t border-border pt-3">
          <Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>
            {`Pokaż ${eventsCount(shown)}`}
          </Button>
          {active > 0 && (
            <Button variant="ghost" onClick={() => void navigate({ search: {} })}>
              Wyczyść
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/** Strumień: every Niche Event with the map; Region, Topics and Weight filter it in the browser. */
export function StreamPage({ filter }: { filter: StreamSearch }) {
  const recent = useRecent();
  const navigate = useNavigate({ from: "/stream" });
  return (
    <div className="grid gap-4">
      <PageHeader title="Strumień" subtitle="Wszystkie Zdarzenia z Niszy z ostatnich 72 h. Filtruj mapą, Tematem i Wagą." />
      {recent.isPending ? (
        <Loading label="Ładuję Zdarzenia" />
      ) : recent.isError ? (
        <LoadError what="Zdarzeń" retry={recent.refetch} />
      ) : (
        (() => {
          const events = recent.data.events;
          const shown = events.filter((e) => matches(e, filter));
          return (
            <div className="grid items-start gap-4 xl:grid-cols-[24rem_minmax(0,1fr)]">
              <aside aria-label="Filtry" className="grid gap-4 max-md:hidden xl:sticky xl:top-4">
                <WorldMap {...mapCounts(events, filter)} selected={filter.region} />
                <Filters filter={filter} />
              </aside>
              <div className="grid min-w-0 gap-3">
              {filter.region && <RegionThreads region={filter.region} />}
              <div className="flex items-center gap-3 border-b border-border pb-2 max-md:sticky max-md:top-0 max-md:z-20 max-md:-mx-4 max-md:bg-bg max-md:px-4 max-md:pt-2">
                <p className="label flex items-center gap-2 text-fg" aria-live="polite">
                  <span aria-hidden className="size-1.5 bg-amber" />
                  <span className="data normal-case">{eventsCount(shown.length)}</span>
                </p>
                <div className="ml-auto md:hidden">
                  <FilterSheet events={events} filter={filter} shown={shown.length} />
                </div>
              </div>
              {shown.length === 0 ? (
                <div className="flex flex-wrap items-center gap-3 frame p-3">
                  <p className="text-muted">Żadne Zdarzenie nie pasuje do filtrów.</p>
                  <Button size="sm" onClick={() => void navigate({ search: {} })}>
                    Wyczyść filtry
                  </Button>
                </div>
              ) : (
                <ol aria-label="Zdarzenia" className="grid gap-2">
                  {shown.map((e) => (
                    <li key={e.id}>
                      <EventCard event={e} compact />
                    </li>
                  ))}
                </ol>
              )}
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
}
