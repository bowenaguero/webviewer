# Multi-profile upload

## Intent
An incident can involve several people and machines. Load several browser profiles at once, see one merged timeline, and tell on every row which profile it came from.

## Goals
- Drop several files, folders or zips at once; each detected profile is imported as its own profile.
- Each profile gets a name (default from signed-in account, else browser + folder; renamable) and a color.
- Row tag shows the profile only when two or more are loaded; single-profile use is unchanged.
- Profiles filter (include/exclude, `profile` URL param) with a count each.
- A profile id is stored per row and as one byte in the column index. Visit chains stay inside one profile.
- "Add another profile" next to "Add another file"; "Remove profile".

## Non-goals
- Compare, `.wvi` and saved-session fidelity for multiple profiles (labels travel; full support later).
- Merging "Add another file" artifacts (Login Data, Cookies) across profiles: they still attach to one profile.

## Approaches
1. Profile byte in the existing single index (chosen): small change, one timeline, fast filters.
2. One index per profile, merged at query time: cleaner isolation, much more query-worker change.
3. Tag rows only in the table: cannot filter or scope chains.

## Left to the builder
Color palette, tag placement, exact wording.
