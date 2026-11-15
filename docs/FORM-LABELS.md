# Repeated Form Labels

Removed appended record numbers from role fields, discipline searches, evidence fields, and the shared opportunity editor. Role/evidence groups use their actual titles. New generic entries and discounts no longer use arbitrary numbered headings. Moderation fields use concise labels instead of repeating the case identifier.

`Field` continues to create unique input, label, and hint IDs with React `useId`; repeated names are scoped by their record group. No CSS hiding or blanket number stripping is used. Wizard step numbers, actual quantities, and offer revision identifiers retain their meaning.

Verification: 72 unit tests, TypeScript checks, and the production build passed. Three Chrome tests passed: repeated-field label/ID/focus checks with edits surviving reload, role discipline/weekly-hour editing, and conditional opportunities through offer revision. Screenshots were captured and opened at 375 and 1440 pixels under `artifacts/form-labels/`. Existing browser selectors now scope repeated fields by their record rather than append a number.

The owner-requested live Testing project was removed separately through a narrowly scoped database transaction after checking its identity and relationships. Its role, owner roster entry, two test activity events, and associated Discord card/thread were removed; its uploaded evidence remains in the owner's upload library. No backend source or unrelated dataset was changed.
