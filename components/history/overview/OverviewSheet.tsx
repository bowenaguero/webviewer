'use client';

import { type ReactNode, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  Crosshair,
  Download,
  Globe,
  LayoutList,
  Puzzle,
  Search,
  TriangleAlert,
} from 'lucide-react';
import EventIcon from '@/components/event/EventIcon';
import { useIocMatchCount, useTimeChecks, useVisitSources } from '@/hooks';
import { type Finding, type Jump, rankFindings, timeFindings } from '@/lib/look-first';
import { type Habits, type Overview, WEEKDAYS, describeSpan, hourLabel, readHabits } from '@/lib/overview';
import type { TimeZoneMode } from '@/lib/types';
import { hasOtherSources } from '../toolbar/VisitSourceFilter';
import { useHistoryFilters } from '../context/HistoryContext';
import { dayLabel, plural, shortDate, shortMoment } from './format';
import { Card, Empty, LinkButton, RowButton, Stat, focusRing } from './parts';

type Show = (apply: (filters: ReturnType<typeof useHistoryFilters>) => void) => void;

const TYPE_TONES: Record<string, string> = {
  Visit: 'text-sky-200',
  Search: 'text-violet-200',
  Download: 'text-teal-200',
  Bookmark: 'text-amber-200',
  Autofill: 'text-rose-200',
  Login: 'text-orange-200',
  Cookie: 'text-lime-200',
  Form: 'text-indigo-200',
  Extension: 'text-green-200',
  Setting: 'text-fuchsia-200',
};

function Skeleton() {
  return (
    <div className="flex flex-col gap-3" role="status">
      <span className="sr-only">Reading your history</span>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[4.25rem] animate-pulse rounded-lg bg-white/[0.05] motion-reduce:animate-none" />
        ))}
      </div>
      <div className="h-56 animate-pulse rounded-lg bg-white/[0.05] motion-reduce:animate-none" />
      <div className="h-40 animate-pulse rounded-lg bg-white/[0.05] motion-reduce:animate-none" />
    </div>
  );
}

function Headline({ overview, habits, zone }: { overview: Overview; habits: Habits; zone: TimeZoneMode }) {
  const top = overview.topSites[0];
  const parts: string[] = [];
  if (top) parts.push(`Mostly ${top.host}`);
  if (habits.busiestHour != null && habits.busiestWeekday != null) {
    parts.push(`most active around ${hourLabel(habits.busiestHour)} on ${WEEKDAYS[habits.busiestWeekday]}s`);
  }
  if (!parts.length) return null;
  const sentence = parts.join(', ');
  return (
    <p className="text-sm leading-6 text-[#e4e4e7]">
      {sentence.charAt(0).toUpperCase() + sentence.slice(1)}.
      <span className="sr-only"> Times in {zone === 'utc' ? 'UTC' : 'your time zone'}.</span>
    </p>
  );
}

function Stats({ overview, habits }: { overview: Overview; habits: Habits }) {
  return (
    <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <Stat value={overview.total.toLocaleString()} label={overview.total === 1 ? 'event' : 'events'} />
      <Stat value={overview.sites.toLocaleString()} label={overview.sites === 1 ? 'site' : 'sites'} />
      <Stat value={habits.days.toLocaleString()} label={habits.days === 1 ? 'active day' : 'active days'} />
      <Stat value={describeSpan(overview.earliest, overview.latest) || '–'} label="first to last" />
    </dl>
  );
}

const SEVERITY = {
  high: { label: 'High', tone: 'border-red-300/40 bg-red-300/[0.07] text-red-50', badge: 'border-red-300/50 text-red-200' },
  review: { label: 'Review', tone: 'border-orange-300/40 bg-orange-300/[0.07] text-orange-50', badge: 'border-orange-300/50 text-orange-200' },
} as const;

const GROUP_ICONS: Record<Finding['group'], ReactNode> = {
  ioc: <Crosshair className="size-4 shrink-0" aria-hidden="true" />,
  extension: <Puzzle className="size-4 shrink-0" aria-hidden="true" />,
  download: <Download className="size-4 shrink-0" aria-hidden="true" />,
  time: <Clock className="size-4 shrink-0" aria-hidden="true" />,
  source: <Globe className="size-4 shrink-0" aria-hidden="true" />,
};

const SHOWN_AT_FIRST = 6;

function LookFirst({ overview, show }: { overview: Overview; show: Show }) {
  const timeChecks = useTimeChecks();
  const sources = useVisitSources();
  const iocs = useIocMatchCount();
  const [all, setAll] = useState(false);
  const findings = useMemo(() => {
    const list: Finding[] = [...overview.findings, ...timeFindings(timeChecks)];
    if (iocs) {
      list.push({
        key: 'ioc',
        severity: 'high',
        group: 'ioc',
        label: iocs === 1 ? 'row matches your IOC list' : 'rows match your IOC list',
        count: iocs,
        jump: { ioc: true },
      });
    }
    if (hasOtherSources(sources)) {
      const other = sources.kinds.filter(({ kind }) => kind !== 'device');
      const count = other.reduce((sum, item) => sum + item.count, 0);
      list.push({
        key: 'source',
        severity: 'review',
        group: 'source',
        label: count === 1 ? 'visit was made on another device' : 'visits were made on another device or imported',
        count,
        jump: { src: other.map((item) => item.kind).join(',') },
      });
    }
    return rankFindings(list);
  }, [overview.findings, timeChecks, sources, iocs]);

  if (!findings.length) return null;
  const shown = all ? findings : findings.slice(0, SHOWN_AT_FIRST);
  const open = (jump: Jump) =>
    show((f) => {
      if (jump.type) f.setFilteredEventTypes({ value: [jump.type] });
      if (jump.clause) f.showField(jump.clause.field, jump.clause.value);
      if (jump.odd) f.setOdd(jump.odd);
      if (jump.ioc) f.setIocOnly(true);
      if (jump.src) f.setSrc(jump.src);
    });
  return (
    <section aria-label="Look at first" className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[#a1a1aa]">
        <TriangleAlert className="size-3.5" aria-hidden="true" />
        Look at first
        <span className="font-normal normal-case tracking-normal">most serious first</span>
      </h3>
      <ul className="flex flex-col gap-2">
        {shown.map((finding) => {
          const tone = SEVERITY[finding.severity];
          return (
            <li key={finding.key}>
              <button
                type="button"
                onClick={() => open(finding.jump)}
                title="Show these rows"
                className={`flex min-h-11 w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm hover:brightness-125 ${tone.tone} ${focusRing}`}
              >
                {GROUP_ICONS[finding.group]}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span>
                    {finding.count > 1 || finding.group !== 'extension' ? (
                      <span className="font-semibold tabular-nums">{finding.count.toLocaleString()} </span>
                    ) : null}
                    {finding.label}
                  </span>
                  {finding.detail && <span className="truncate text-xs opacity-75">{finding.detail}</span>}
                </span>
                <span className={`shrink-0 rounded-sm border px-1 text-[10px] uppercase tracking-wide ${tone.badge}`}>
                  {tone.label}
                </span>
                <ArrowUpRight className="size-4 shrink-0 opacity-70" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {findings.length > SHOWN_AT_FIRST && (
        <LinkButton onClick={() => setAll((value) => !value)}>
          {all ? 'Show fewer' : `Show all ${findings.length} findings`}
        </LinkButton>
      )}
    </section>
  );
}

function TopSites({ overview, show }: { overview: Overview; show: Show }) {
  const max = overview.topSites[0]?.visits || 1;
  const zone = useHistoryFilters().timeZone;
  return (
    <Card title="Top sites" icon={Globe} aside={<span className="text-xs text-[#a1a1aa]">by visits</span>}>
      {overview.topSites.length ? (
        <ol className="flex flex-col">
          {overview.topSites.map((site, at) => (
            <li key={site.host}>
              <RowButton
                onClick={() => show((f) => f.showField('apex', site.host))}
                title={`Show every visit to ${site.host}. Last visit ${shortMoment(site.last, zone)}.`}
              >
                <span className="w-4 shrink-0 text-right text-xs tabular-nums text-[#8a8a96]" aria-hidden="true">
                  {at + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-[#f4f4f5]">{site.host}</span>
                    <span className="shrink-0 text-xs tabular-nums text-[#d4d4d8]">
                      {plural(site.visits, 'visit')}
                    </span>
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
                    <span
                      className="block h-full rounded-full bg-sky-300/80"
                      style={{ width: `${Math.max(3, (site.visits / max) * 100)}%` }}
                    />
                  </span>
                  <span className="text-xs text-[#a1a1aa]">
                    {plural(site.pages, 'page')} · last {shortDate(site.last, zone)}
                  </span>
                </span>
              </RowButton>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No page visits in this file.</Empty>
      )}
      {overview.onceSites > 0 && overview.sites > overview.topSites.length && (
        <LinkButton onClick={() => show((f) => f.setSeen(1))}>
          {plural(overview.onceSites, 'site')} visited only once
        </LinkButton>
      )}
    </Card>
  );
}

function Bars({ values, peak, labels, label, className }: { values: number[]; peak: number | null; labels: string[]; label: string; className: string }) {
  const max = Math.max(...values, 1);
  return (
    <div role="img" aria-label={label} className={`flex items-end gap-[3px] ${className}`}>
      {values.map((value, at) => (
        <div
          key={labels[at] + at}
          title={`${labels[at]}: ${plural(value, 'event')}`}
          className="flex h-full min-w-0 flex-1 items-end rounded-[2px] bg-white/[0.04]"
        >
          <div
            className={`w-full rounded-[2px] ${at === peak ? 'bg-sky-300' : 'bg-sky-300/35'}`}
            style={{ height: `${value ? Math.max(4, (value / max) * 100) : 0}%` }}
          />
        </div>
      ))}
    </div>
  );
}

const HOUR_LABELS = Array.from({ length: 24 }, (_, hour) => hourLabel(hour));
const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function Habit({ habits, zone, show }: { habits: Habits; zone: TimeZoneMode; show: Show }) {
  const busiest = habits.busiestDay;
  const openDay = () => {
    if (!busiest) return;
    const [year, month, day] = busiest.key.split('-').map(Number);
    const start = zone === 'utc' ? Date.UTC(year, month - 1, day) : new Date(year, month - 1, day).getTime();
    const end = (zone === 'utc' ? Date.UTC(year, month - 1, day + 1) : new Date(year, month - 1, day + 1).getTime()) - 1;
    show((f) => f.setTimeWindow(start, end));
  };
  return (
    <Card title="When it happened" icon={CalendarDays} aside={<span className="text-xs text-[#a1a1aa]">{zone === 'utc' ? 'UTC' : 'Your time zone'}</span>}>
      {habits.busiestHour == null ? (
        <Empty>No page visits with a time in this file.</Empty>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-[#a1a1aa]">By hour of day</p>
            <Bars
              values={habits.hours}
              peak={habits.busiestHour}
              labels={HOUR_LABELS}
              label={`Activity by hour. Busiest around ${hourLabel(habits.busiestHour)}.`}
              className="h-16"
            />
            <div className="relative h-3 text-[10px] tabular-nums text-[#8a8a96]" aria-hidden="true">
              {[0, 6, 12, 18].map((hour) => (
                <span key={hour} className="absolute top-0 whitespace-nowrap" style={{ left: `${(hour / 24) * 100}%` }}>
                  {hourLabel(hour)}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-[#a1a1aa]">By day of week</p>
            <Bars
              values={habits.weekdays}
              peak={habits.busiestWeekday}
              labels={WEEKDAYS}
              label={`Activity by weekday. Busiest on ${WEEKDAYS[habits.busiestWeekday ?? 0]}s.`}
              className="h-10"
            />
            <div className="flex gap-[3px] text-[10px] text-[#8a8a96]" aria-hidden="true">
              {DAY_INITIALS.map((initial, at) => (
                <span key={at} className="flex-1 text-center">
                  {initial}
                </span>
              ))}
            </div>
          </div>
          {busiest && (
            <RowButton onClick={openDay} title="Show only this day">
              <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                <span className="text-sm text-[#f4f4f5]">
                  Busiest day <span className="font-medium">{dayLabel(busiest.key)}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-[#d4d4d8]">{plural(busiest.count, 'visit')}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-[#a1a1aa]" aria-hidden="true" />
            </RowButton>
          )}
        </>
      )}
    </Card>
  );
}

function Downloads({ overview, zone, show }: { overview: Overview; zone: TimeZoneMode; show: Show }) {
  const { downloads } = overview;
  return (
    <Card
      title="Downloads"
      icon={Download}
      aside={downloads.total ? <span className="text-xs tabular-nums text-[#a1a1aa]">{downloads.total.toLocaleString()} total</span> : null}
    >
      {downloads.total === 0 ? (
        <Empty>Nothing was downloaded.</Empty>
      ) : (
        <>
          <ul className="flex flex-wrap gap-1.5" aria-label="Kinds of file">
            {downloads.kinds.slice(0, 5).map((kind) => (
              <li
                key={kind.label}
                className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-[#d4d4d8]"
              >
                {kind.label} <span className="tabular-nums text-[#f4f4f5]">{kind.count.toLocaleString()}</span>
              </li>
            ))}
          </ul>
          <ul className="flex flex-col">
            {downloads.recent.map((item) => (
              <li key={item.id}>
                <RowButton
                  onClick={() =>
                    show((f) => {
                      f.setFilteredEventTypes({ value: ['Download'] });
                      f.showField('title', item.name);
                    })
                  }
                  title="Show this download"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs text-[#f4f4f5]">{item.name}</span>
                      {item.runs && (
                        <span className="shrink-0 rounded-sm border border-orange-300/40 px-1 text-[10px] uppercase tracking-wide text-orange-200">
                          Runs
                        </span>
                      )}
                    </span>
                    <span className="truncate text-xs text-[#a1a1aa]">
                      {item.kind}
                      {item.host ? ` · from ${item.host}` : ''} · {shortMoment(item.time, zone)}
                    </span>
                  </span>
                </RowButton>
              </li>
            ))}
          </ul>
          {downloads.total > downloads.recent.length && (
            <LinkButton onClick={() => show((f) => f.setFilteredEventTypes({ value: ['Download'] }))}>
              All {downloads.total.toLocaleString()} downloads
            </LinkButton>
          )}
        </>
      )}
    </Card>
  );
}

function Extensions({ overview, zone, show }: { overview: Overview; zone: TimeZoneMode; show: Show }) {
  const { extensions } = overview;
  if (!extensions.total) return null;
  return (
    <Card
      title="Extensions"
      icon={Puzzle}
      aside={<span className="text-xs tabular-nums text-[#a1a1aa]">{extensions.total.toLocaleString()} total</span>}
    >
      <ul className="flex flex-col">
        {extensions.recent.map((item) => (
          <li key={item.id}>
            <RowButton
              onClick={() =>
                show((f) => {
                  f.setFilteredEventTypes({ value: ['Extension'] });
                  f.showField('title', item.name);
                })
              }
              title="Show this extension"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm text-[#f4f4f5]">{item.name}</span>
                <span className="truncate text-xs text-[#a1a1aa]">
                  {[item.version && `v${item.version}`, item.status, item.time > 0 && `added ${shortDate(item.time, zone)}`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </RowButton>
          </li>
        ))}
      </ul>
      {extensions.total > extensions.recent.length && (
        <LinkButton onClick={() => show((f) => f.setFilteredEventTypes({ value: ['Extension'] }))}>
          All {extensions.total.toLocaleString()} extensions
        </LinkButton>
      )}
    </Card>
  );
}

function Searches({ overview, zone, show }: { overview: Overview; zone: TimeZoneMode; show: Show }) {
  const { searches } = overview;
  if (!searches.total) return null;
  return (
    <Card
      title="Recent searches"
      icon={Search}
      aside={<span className="text-xs tabular-nums text-[#a1a1aa]">{searches.total.toLocaleString()} total</span>}
    >
      <ul className="flex flex-col">
        {searches.recent.map((item) => (
          <li key={item.term}>
            <RowButton onClick={() => show((f) => f.showField('search', item.term))} title="Show this search">
              <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                <span className="truncate text-sm text-[#f4f4f5]">{item.term}</span>
                <span className="shrink-0 text-xs text-[#a1a1aa]">{shortDate(item.time, zone)}</span>
              </span>
            </RowButton>
          </li>
        ))}
      </ul>
      <LinkButton onClick={() => show((f) => f.showField('search', '*'))}>All searches</LinkButton>
    </Card>
  );
}

function Contents({ overview, show }: { overview: Overview; show: Show }) {
  return (
    <Card title="What is in the file" icon={LayoutList}>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {overview.counts.map((item) => (
          <li key={item.type}>
            <button
              type="button"
              onClick={() => show((f) => f.setFilteredEventTypes({ value: [item.type] }))}
              title={`Show only ${item.type} rows`}
              className={`-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 text-left hover:bg-white/[0.06] md:min-h-9 ${focusRing}`}
            >
              <span className={TYPE_TONES[item.type] || 'text-[#d4d4d8]'}>
                <EventIcon eventType={item.type} size="sm" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-[#d4d4d8]">{item.type}</span>
              <span className="text-sm font-medium tabular-nums text-[#f4f4f5]">{item.count.toLocaleString()}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function OverviewSheet({
  overview,
  failed,
  onShow,
}: {
  overview: Overview | null;
  failed: boolean;
  onShow: () => void;
}) {
  const filters = useHistoryFilters();
  const { timeZone: zone } = filters;
  const habits = useMemo(() => (overview ? readHabits(overview.hourly, zone) : null), [overview, zone]);

  const show: Show = (apply) => {
    filters.clearFilters();
    apply(filters);
    onShow();
  };

  if (failed) return <Empty>Could not read an overview of this file.</Empty>;
  if (!overview || !habits) return <Skeleton />;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Headline overview={overview} habits={habits} zone={zone} />
        <Stats overview={overview} habits={habits} />
      </div>
      <LookFirst overview={overview} show={show} />
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <TopSites overview={overview} show={show} />
          <Downloads overview={overview} zone={zone} show={show} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Habit habits={habits} zone={zone} show={show} />
          <Extensions overview={overview} zone={zone} show={show} />
          <Searches overview={overview} zone={zone} show={show} />
          <Contents overview={overview} show={show} />
        </div>
      </div>
    </div>
  );
}

export function overviewSubtitle(overview: Overview | null, zone: TimeZoneMode) {
  if (!overview) return '';
  const range =
    overview.earliest != null && overview.latest != null
      ? `${shortDate(overview.earliest, zone)} to ${shortDate(overview.latest, zone)}`
      : '';
  return [overview.browser, range].filter(Boolean).join(' · ');
}

