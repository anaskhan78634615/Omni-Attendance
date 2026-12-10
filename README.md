# Omni Attendance V1
Run with a local HTTP server (`python -m http.server 8000`) or deploy this folder as a static site on Vercel (Other framework, no build command). Local demo is not authenticated; use fictional data only.

## Firebase
Create a Firebase project and web app, enable Email/Password authentication, create one admin user and copy its UID. Create Firestore in production mode. Paste the web config object and UID into config.js. Replace REPLACE_WITH_ADMIN_UID in firestore.rules and publish those rules in Firebase console. Never use public read/write rules. Deploy to HTTPS, add your domain to Authentication authorized domains if needed. Sign in online first and load the app; test offline, reconnect and verify sync before using real records. Use a private device: persistent cache can retain records after logout. Clear site data on shared devices (only after syncing).

## Workflow
Create schools and classes, then batches and subjects, topics and students. Select lecture details and load students, mark every student and save. Repeat topic with different lecture titles/dates. Reports support combined filters, CSV (Excel compatible), and browser print to PDF. Late counts as present; half day counts as 0.5. Dashboard counts student-lecture records, not unique students. Install from browser menu after HTTPS deployment.

## Limitations
Prototype uses one Firestore document, with 1 MiB limit and last-write-wins conflicts; use one device at a time, and migrate to per-record collections before scaling. No bulk student import, multi-batch membership, delete/archive, native XLSX, or calendar yet. School reports use current student school. Cloud credentials and live/offline browser tests are not included. Backup is unencrypted JSON; keep it private. Obtain appropriate permissions for student data and collect only necessary information.

## Configuration update
This package requires configuration and does not fall back to local demo. Open config.js, fill the blank Firebase web config values and adminUID, then save. The measurementId is optional. The existing Firebase integration uses institutes/{uid}; the supplied firestore.rules restrict access to that document only. Replace the UID placeholder and publish if you want the narrower rules. Test with fictional data, including denied access from an unauthorized account. Never put passwords or service-account keys in source code. Do not clear browser data while writes are pending.

V2.1: Global subjects; duplicate names merged on load, references remapped, topic class inherited from legacy subject. Migration persists on next save. Back up first; retain config.js and rules. Legacy topics without class remain usable across classes until edited.
