import FileLocations from './FileLocations';
import { GUIDE_SECTIONS } from './nav';
import {
  B,
  Callout,
  Code,
  Kbd,
  P,
  Row,
  Rows,
  Section,
  Steps,
  Sub,
} from './parts';
import EventIcon from '@/components/event/EventIcon';
import {
  HELP_ADD_FILES,
  HELP_ADD_PRIVACY,
  HELP_ADD_WHERE,
  HELP_CLOSED,
  HELP_FILES,
  HELP_LOOKUP,
  HELP_LOOKUP_PRIVACY,
  HELP_PROFILE_FILES,
  HELP_PROFILE_INTRO,
  HELP_PROFILE_SKIPPED,
  HELP_PROFILE_STEPS,
} from '@/components/fileupload/config';
import { IOC_GUIDE } from '@/lib/ioc';
import { SEARCH_TAGS } from '@/lib/query';
import { TIME_FLAG_INFO, TIME_FLAG_KINDS } from '@/lib/time-sanity';
import { SOURCE_LABELS, SOURCE_KINDS, sourceDetail } from '@/lib/visit-source';
import { ClockAlert, Pin } from 'lucide-react';

const icon = (id: string) =>
  GUIDE_SECTIONS.find((section) => section.id === id)!.icon;

const EVENT_TYPES = [
  { type: 'Visit', what: 'A page that was opened.' },
  {
    type: 'Search',
    what: 'A visit to a search results page. The words searched for are read from the address.',
  },
  {
    type: 'Download',
    what: 'A file that was downloaded: where it came from, where it was saved, and its hash (Chrome and Edge).',
  },
  { type: 'Bookmark', what: 'A page that was saved to the bookmarks.' },
  {
    type: 'Autofill',
    what: 'Something typed into a form and remembered by the browser.',
  },
  {
    type: 'Login',
    what: 'A saved login. You see the site, the user name and the dates, never the password.',
  },
  {
    type: 'Cookie',
    what: 'A cookie. You see the site, the name and the dates, never the value.',
  },
  {
    type: 'Form',
    what: 'Saved form history from Web Data or formhistory.sqlite.',
  },
  {
    type: 'Extension',
    what: 'An installed browser extension, with the permissions it asked for.',
  },
  {
    type: 'Setting',
    what: 'A site permission or a fact about the profile, read from Preferences.',
  },
];

export default function Sections() {
  return (
    <>
      <Section
        id="find-file"
        icon={icon('find-file')}
        title="Find your history file"
        lede="Each browser keeps its history in one file. The name depends on the browser."
      >
        <Rows>
          {HELP_FILES.map((item) => (
            <Row key={item.file} term={item.browsers}>
              <Code>{item.file}</Code>
            </Row>
          ))}
        </Rows>
        <Callout tone="warning">{HELP_CLOSED}</Callout>
        <Sub>Where it is on your system</Sub>
        <FileLocations />
      </Section>

      <Section
        id="profile"
        icon={icon('profile')}
        title="Open a whole profile"
        lede={HELP_PROFILE_INTRO}
      >
        <Steps items={HELP_PROFILE_STEPS} />
        <Callout tone="privacy">{HELP_PROFILE_SKIPPED}</Callout>
        <Sub>Files it reads</Sub>
        <ul className="space-y-2 text-sm leading-6 text-gray-300">
          {HELP_PROFILE_FILES.map((line) => (
            <li key={line} translate="no">
              {line}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="add-files"
        icon={icon('add-files')}
        title="Add more files"
        lede={
          <>
            History is the start. Once it loads, choose <B>Add another file</B>{' '}
            to put saved logins, cookies, form history, bookmarks or installed
            extensions on the same timeline.
          </>
        }
      >
        <Callout tone="privacy">{HELP_ADD_PRIVACY}</Callout>
        <Rows>
          {HELP_ADD_FILES.map((item) => (
            <Row key={`${item.what}-${item.file}`} term={item.what}>
              <Code>{item.file}</Code>
              <span className="mt-0.5 block text-sm leading-6 text-gray-300">
                {item.browsers}
              </span>
            </Row>
          ))}
        </Rows>
        <P>{HELP_ADD_WHERE}</P>
      </Section>

      <Section
        id="rows"
        icon={icon('rows')}
        title="Read a row"
        lede="Every line is one event. The icon on the left says what kind. Select a row to open it and see the full details."
      >
        <Rows>
          {EVENT_TYPES.map((item) => (
            <Row
              key={item.type}
              term={
                <span className="inline-flex h-7 items-center gap-2.5">
                  <span className="flex size-5 items-center justify-center">
                    <EventIcon eventType={item.type} size="md" />
                  </span>
                  {item.type}
                </span>
              }
            >
              {item.what}
            </Row>
          ))}
        </Rows>

        <Sub>How we got here</Sub>
        <P>
          An open row shows the chain of pages that led to it, with the time
          between each step. For a download, that is the page that offered the
          file and the redirects before it.
        </P>

        <Sub>Visit source tags</Sub>
        <P>
          Chrome and Edge record where a visit was made. A visit made on this
          computer has no tag. Anything else is tagged, because it was not
          browsed here and its time comes from somewhere else.
        </P>
        <Rows>
          {SOURCE_KINDS.filter((kind) => kind !== 'device').map((kind) => (
            <Row key={kind} term={SOURCE_LABELS[kind]}>
              {sourceDetail(
                kind === 'imported'
                  ? 'Imported from another browser'
                  : SOURCE_LABELS[kind],
              )}
            </Row>
          ))}
        </Rows>
        <P>
          The Visit source filter shows up only when the file has visits from
          somewhere else.
        </P>
      </Section>

      <Section
        id="search"
        icon={icon('search')}
        title="Search and filters"
        lede="Type words to match titles and addresses. Add a filter to narrow the results, and combine as many as you like."
      >
        <p className="max-w-prose break-words rounded-lg border border-white/15 bg-gray-950 px-4 py-3 font-mono text-base text-gray-50" translate="no">
          host:example.com ext:zip
        </p>
        <P>
          Start a filter with <Code>-</Code> to leave matches out, as in{' '}
          <Code>-type:Visit</Code>. Regular expressions work too. An invalid
          pattern is searched as plain text.
        </P>
        <Rows>
          {SEARCH_TAGS.map((item) => (
            <Row key={item.tag} term={item.example} mono>
              {item.description}
            </Row>
          ))}
        </Rows>
        <Sub>The Filters menu</Sub>
        <Rows>
          <Row term="Event type">Show only the kinds of event you pick.</Row>
          <Row term="Date range">Show one stretch of time.</Row>
          <Row term="Rare hosts only">
            Keep only sites that appear a few times. A site seen once or twice
            stands out in a long history.
          </Row>
          <Row term="Notes">
            Show only pinned rows, rows with a note or tag, or one tag.
          </Row>
          <Row term="Visit source">
            Show visits that were synced, added by an extension, or imported.
          </Row>
          <Row term="Timestamp warnings">
            Show only rows with a time that looks wrong.
          </Row>
        </Rows>
      </Section>

      <Section
        id="timeline"
        icon={icon('timeline')}
        title="Activity over time"
        lede={
          <>
            The chart above the results counts events in each slice of time.
            Tall bars are busy periods and flat stretches are quiet ones. It
            follows your search and filters, so you can chart just the downloads
            or just one site.
          </>
        }
      >
        <P>
          <B>Drag across the chart</B> to show only that time. Keyboard users
          can focus the chart, hold Shift with the arrow keys to select, and
          press Enter. Remove the time chip above the chart to go back.
        </P>
        <Sub>Everything around one event</Sub>
        <P>
          Open any row and choose <B>Show everything within</B> to list every
          event a few minutes either side of it. This clears your other filters
          so nothing is hidden. Choose Undo to get them back.
        </P>
      </Section>

      <Section
        id="time-warnings"
        icon={icon('time-warnings')}
        title="Timestamp warnings"
        lede="Backtrack checks the time on every row. A row whose time cannot be right gets a warning, because history that was edited or came from a wrong clock can mislead an investigation."
      >
        <P>
          Look for the{' '}
          <span className="inline-flex translate-y-0.5 items-center rounded-sm border border-orange-300/40 bg-orange-300/10 px-1.5 py-0.5 text-orange-100">
            <ClockAlert className="size-3.5" aria-hidden="true" />
          </span>{' '}
          badge on a row, or the <B>Timestamp warnings</B> button above the
          results. The button appears only when a file has something to flag.
          Select it to show just those rows.
        </P>
        <Rows>
          {TIME_FLAG_KINDS.map((kind) => (
            <Row key={kind} term={TIME_FLAG_INFO[kind].label}>
              {TIME_FLAG_INFO[kind].detail}
            </Row>
          ))}
        </Rows>
        <Callout tone="note">
          A warning is a lead, not proof. Synced visits and a drifting clock can
          both set one off.
        </Callout>
      </Section>

      <Section
        id="iocs"
        icon={icon('iocs')}
        title="Match IOCs"
        lede={
          <>
            Got indicators of compromise (IOCs) from an incident report or
            threat feed? Choose <B>Match IOCs</B> above the results and paste
            them in. Backtrack marks every visit and download that matches.
          </>
        }
      >
        <P>
          Turn on <B>Show matching rows only</B> to hide everything else. On a
          phone, Match IOCs is under More actions.
        </P>
        <Sub>What it matches</Sub>
        <Rows>
          {IOC_GUIDE.map((item) => (
            <Row
              key={item.example}
              term={<span className="break-all">{item.example}</span>}
              mono
            >
              {item.description}
            </Row>
          ))}
        </Rows>
        <P>
          Plain text, CSV, and simple STIX 2 files work, and defanged forms such
          as <Code>hxxp</Code> and <Code>[.]</Code> are fine. Your list stays in
          this browser.
        </P>
      </Section>

      <Section
        id="lookup"
        icon={icon('lookup')}
        title="Look something up"
        lede={HELP_LOOKUP}
      >
        <Callout tone="privacy">{HELP_LOOKUP_PRIVACY}</Callout>
      </Section>

      <Section
        id="notes"
        icon={icon('notes')}
        title="Pins, tags and notes"
        lede="Open a row to mark it up as you work. Your marks are saved in this browser and tied to the event itself, so they come back if you load the same history again."
      >
        <Rows>
          <Row
            term={
              <span className="inline-flex items-center gap-2">
                <Pin className="size-4" aria-hidden="true" /> Pin
              </span>
            }
          >
            Flag a row as important.
          </Row>
          <Row term="Tag">
            Group rows with a short label, such as phishing or exfil.
          </Row>
          <Row term="Note">
            Write down what you found. It saves as you type.
          </Row>
        </Rows>
        <P>
          Use the <B>Notes</B> filter to see only your pinned or marked rows.
          Then choose <B>Export</B> and <B>Findings report</B> to download them
          as a Markdown write-up.
        </P>
      </Section>

      <Section
        id="sessions"
        icon={icon('sessions')}
        title="Save your work"
        lede="Close the tab and your history is still here, but it is worth saving where you left off."
      >
        <Rows>
          <Row term="Sessions">
            Saved in this browser. Open the Sessions menu above the results, or
            go to the Sessions page to rename, download or delete them. They are
            also listed on the start page.
          </Row>
          <Row term="Session file">
            In the Sessions menu, choose Save this session, then download a file
            instead. Tick <B>Include the history</B> and you get a{' '}
            <Code>.wvi</Code> file that opens on its own, without the original
            history file. Without it, you get just your notes, IOC list and
            filters. Choose Open a file in the same menu to load one.
          </Row>
          <Row term="Start over">
            Clears the history from this browser. Saved sessions stay.
          </Row>
        </Rows>
        <P>
          To reopen a saved session or file, drop it on the start page like a
          history file.
        </P>
      </Section>

      <Section
        id="export"
        icon={icon('export')}
        title="Export"
        lede="The Export button sends what you are looking at to a file, so search and filter first."
      >
        <Rows>
          <Row term="CSV and XLSX">
            For spreadsheets. CSV formulas are neutralized and XLSX cells are
            plain text.
          </Row>
          <Row term="JSON">For scripts and other tools.</Row>
          <Row term="SQLite">A database you can query.</Row>
          <Row term="Findings report">
            A Markdown write-up of your pinned and marked rows.
          </Row>
        </Rows>
        <P>
          Each exported row carries its timestamp warnings, pin, tags, note and
          the chain of pages that led to it. Times follow the time zone you
          chose in View settings.
        </P>
      </Section>

      <Section
        id="shortcuts"
        icon={icon('shortcuts')}
        title="Keyboard shortcuts"
      >
        <Rows>
          <Row term={<Kbd>?</Kbd>}>Open this page.</Row>
          <Row term={<Kbd>/</Kbd>}>Jump to search.</Row>
          <Row term={<Kbd>O</Kbd>}>
            Open the overview: top sites, when it happened, downloads,
            extensions, and searches.
          </Row>
          <Row
            term={
              <span className="inline-flex gap-1.5">
                <Kbd>[</Kbd>
                <Kbd>]</Kbd>
              </span>
            }
          >
            Previous and next page of results.
          </Row>
          <Row term={<Kbd>Esc</Kbd>}>
            Clear the search, or clear your filters.
          </Row>
          <Row
            term={
              <span className="inline-flex gap-1.5">
                <Kbd>Ctrl</Kbd>
                <Kbd>K</Kbd>
              </span>
            }
          >
            Open the command palette. On a Mac use <Kbd>⌘</Kbd> <Kbd>K</Kbd>.
          </Row>
        </Rows>
      </Section>
    </>
  );
}
