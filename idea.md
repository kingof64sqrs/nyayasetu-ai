# NyayaSetu — Backend & UI Flow Specification

> **Purpose:** This document defines exactly what needs to be built for the backend and how each UI screen connects to it. No code structure. No file names. Pure functional specification — what must happen, in what order, and why.

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [UI Screen Flow — The Government User Journey](#2-ui-screen-flow)
3. [Backend Functional Requirements — Screen by Screen](#3-backend-functional-requirements)
4. [The AI Pipeline — What Must Happen Inside](#4-the-ai-pipeline)
5. [Data That Must Be Stored](#5-data-that-must-be-stored)
6. [The Audit Trail — Non-Negotiable](#6-the-audit-trail)
7. [Dashboard Logic — Trusted Data Only](#7-dashboard-logic)
8. [Notification & Alert System](#8-notification--alert-system)
9. [Karnataka-Specific Rules Hardcoded in Backend](#9-karnataka-specific-rules)
10. [Edge Cases the Backend Must Handle](#10-edge-cases-the-backend-must-handle)

---

## 1. System Overview

NyayaSetu sits between the existing Karnataka High Court CIS API and the government officers who must act on judgments. The system has one job: turn an unstructured PDF judgment into a verified, actionable task that no officer can miss.

**The core loop is:**

```
PDF arrives → AI extracts → AI generates action plan → 
Officer verifies → Approved record → Dashboard shows it → Officer acts
```

Nothing reaches the dashboard that has not been verified by a human. That is the system's core promise and must be architecturally enforced — not just a UI rule.

**Two types of users:**

- **Reviewing Officer** — the person who verifies extracted data, edits fields, approves or rejects records. Typically a Section Officer or Under Secretary level.
- **Decision Maker** — the person who reads the dashboard and decides compliance action. Typically a Secretary, IAS officer, or Department Head. They only see approved, clean data.

These can be the same person in a smaller department, but the system must support them being different.

---

## 2. UI Screen Flow

This describes the exact journey a user takes through your four screens and what they expect from each one.

### Screen 1 — Dashboard (Command Dashboard)

**Who sees this:** Both user types. This is the landing screen after login.

**What the officer needs from this screen:**
- Instant answer to: "What is urgent right now?"
- A live count of: urgent appeals (those nearing the 90-day window), pending review cases, verified/compliant cases, and current AI confidence average.
- A table showing active cases with: Case ID, Department, Status, Countdown timer, and a quick action button.
- An activity feed showing what the AI has done recently — extraction complete, flag raised, new case arrived.

**What must NOT appear here:** Any case that has not been verified. The dashboard is a trusted-data-only zone. If a case is in AI processing or awaiting verification, it appears in the "Pending Review" count but not in the main active track table.

**User actions from this screen:**
- Click "New Compliance Check" → goes to Ingestion screen.
- Click any case row → goes directly to that case's Verification or Compliance detail screen depending on its status.
- Click "View All" on Active Compliance Track → filtered list view.

---

### Screen 2 — Ingestion

**Who sees this:** Reviewing Officer.

**What the officer needs from this screen:**
- A way to upload a PDF (drag and drop or file browser).
- Immediate feedback that the upload was received.
- A queue showing all PDFs currently being processed — with a progress indicator per file (percentage or status label: Queued → OCR → Extracting → Action Plan → Ready for Review).
- A preview panel: once a file is in the queue and processing has started, the officer can see a thumbnail/preview of the PDF on screen (the dark panel in your UI showing the Karnataka High Court header).
- On the right panel: early extraction results as they appear — Case Reference number, Petitioner name, Statutes cited. These appear progressively as the AI completes each step.

**What must NOT happen here:** The officer cannot proceed to the next screen until processing is fully complete. Show a "Confirm Extraction" button only when the AI pipeline has finished and produced a result.

**User actions from this screen:**
- Upload PDF → triggers the full AI pipeline.
- Click "Confirm Extraction" when processing is complete → goes to Verification screen for that case.
- See existing queue items → can click any completed item to go to its Verification screen.

**Important UX detail from your screenshot:** The PDF preview panel in the center shows the actual PDF rendering with the Karnataka HC header visible. The right panel shows structured data cards appearing. This split must reflect real data — the case reference, petitioner, and statutes shown must come from the AI extraction, not placeholders.

---

### Screen 3 — Verification Engine

**Who sees this:** Reviewing Officer.

**What the officer needs from this screen:**
- The full judgment PDF rendered on the left, scrollable.
- On the right: each extracted field as a card — with the extracted value, the confidence score (percentage), and the source text quoted from the PDF.
- When the officer clicks any field card on the right, the PDF on the left must scroll to and visually highlight the sentence that produced that extraction. This is the most technically important feature of the whole system.
- The ability to edit any field value inline — clicking Edit on a card makes the value editable.
- A "Flag Review" button for fields the officer is unsure about — flags it for senior review without blocking the rest.
- An "Approve & Finalize" button that only becomes active when all mandatory fields have been either confirmed or edited.
- The LLM Reasoning Trace panel at the bottom of your screenshot — this shows the officer exactly how the AI arrived at its extraction. This is the explainability requirement.

**What must NOT happen here:** The officer cannot approve a record if any field marked as "low confidence" has not been actively reviewed. The system must force the officer to look at every low-confidence field before Approve becomes clickable.

**Confidence color rules (backend must produce these labels):**
- 90%+ → Green (high confidence, officer can quick-approve)
- 70–89% → Amber (medium, officer should verify)
- Below 70% → Red (low, officer must actively confirm or edit before approval is enabled)

**User actions from this screen:**
- Review fields → PDF scrolls to source.
- Edit a field → saves edited value + reason + timestamp.
- Flag for review → marks field, notifies senior.
- Approve & Finalize → record becomes verified, moves to dashboard.
- Reject → record is discarded, reason logged, officer can re-upload.

---

### Screen 4 — Compliance Status & Action Plan

**Who sees this:** Primarily Decision Makers (IAS officers, Secretaries). Also accessible to Reviewing Officers.

**What the officer needs from this screen:**
- A clear header: file ID, priority level (High / Medium / Low — auto-assigned by AI, confirmed by reviewer).
- The action plan as a list of mandatory requirements — each item with: title, description, deadline (hard or soft), responsible department, responsible officer name (if identifiable), status (Pending / In Progress / Completed).
- A "Generate IAS Brief" button — produces a one-page summary of the case and required actions, formatted for a busy IAS officer who won't read the full plan.
- An Audit Trail panel on the right showing the complete history: when the PDF arrived, when AI extracted, who reviewed, what was edited, when it was approved.
- A Legal Precedent & Reference section at the bottom — related Karnataka High Court cases or relevant statutes the AI identified as relevant.

**What must NOT appear here:** Any unverified data. This screen only renders for records with status = Approved.

---

### Screen 5 — Audit (Sidebar navigation item)

**Who sees this:** System administrators, senior officers.

**What it shows:**
- Every action taken in the system with full detail: who, what, when, before value, after value.
- Filterable by date, officer, case ID, department.
- Export to PDF or CSV for accountability reporting.

This screen is read-only. No actions can be taken here.

---

## 3. Backend Functional Requirements — Screen by Screen

### For the Dashboard screen, the backend must:

- Return live counts: urgent appeals count (cases where days remaining ≤ 15), pending review count, compliant/verified count, and average AI confidence across all processed cases this month.
- Return the Active Compliance Track table — only cases with status = Verified/Approved, with days remaining calculated fresh on every request (not stored — computed from order date + limitation period each time it is fetched).
- Return the AI Activity Feed — a log of the last 10 system events across all cases (extraction complete, flag raised, new PDF arrived, verification done).
- The countdown timer shown in your UI (32:45:12 format) means days:hours:minutes remaining until deadline. This must tick in real time on the frontend. The backend provides the target deadline datetime; the frontend computes the display.

### For the Ingestion screen, the backend must:

- Accept a PDF file upload and return a job ID immediately. The officer should never wait on a loading screen — they get a job ID and the queue shows progress.
- Run the full AI pipeline asynchronously (explained in Section 4).
- Report pipeline stage progress so the frontend queue can show: Queued → OCR Processing → AI Extraction → Action Plan Generation → Ready for Review.
- Return early partial results: as soon as the case reference number and petitioner name are extracted (first LLM call), send those to the frontend so the right panel populates progressively.
- Support the CIS API integration: the system must also accept PDF payloads pushed from the Karnataka High Court CIS API (not just manual upload). When a case is disposed in the HC and the PDF is auto-fetched into CCMS, NyayaSetu must process it automatically and add it to the ingestion queue.

### For the Verification screen, the backend must:

- Return the complete extraction result for a given case: all fields, all confidence scores, and critically — the character offset for each extracted piece of text (start position and end position in the raw PDF text). The frontend uses these offsets to highlight the source in PDF.js.
- Return the LLM reasoning trace — the actual reasoning steps the AI used to arrive at each extraction. This is what shows in the "LLM Reasoning Trace" panel at the bottom of your screenshot.
- Accept field edit submissions: when an officer edits a field, the backend stores the original AI value, the new officer value, the reason, and the timestamp.
- Accept field-level approval or flagging.
- Accept final Approve or Reject for the whole record — and enforce the rule that no low-confidence field may remain unreviewed.
- On Approve: change record status to Verified, write to audit trail, trigger dashboard update.
- On Reject: change record status to Rejected, log reason, do not move to dashboard.

### For the Compliance/Action Plan screen, the backend must:

- Return the full approved action plan for a case.
- Generate the IAS Brief on demand — this is a second AI call that summarizes the action plan into a 300-word structured brief: case summary, top 3 actions required, most urgent deadline, recommended first step. It is generated fresh when the button is clicked, not stored in advance.
- Return the audit trail for that case.
- Return related legal precedents — this comes from a Karnataka HC case database lookup (or from what the AI identified during extraction).
- Accept status updates on individual action items: officer marks an item as "In Progress" or "Completed" — this updates the item status and logs to audit trail.

---

## 4. The AI Pipeline

This is what runs after a PDF is uploaded. It must run as a background job, not blocking the user.

### Stage 1 — PDF Ingestion and Type Detection

The system receives the PDF. It checks whether the PDF contains selectable text (digital PDF) or whether it is a scanned image (no text layer). This detection is automatic.

- If digital: extract raw text directly using a PDF parsing library. Preserve page numbers and approximate character positions.
- If scanned: run OCR. For Karnataka judgments, OCR must be configured for both English and Kannada (`eng+kan`). After OCR, the result is treated identically to a digital PDF's extracted text.

At the end of Stage 1, the system has: raw text, page structure, approximate character positions for each text block.

### Stage 2 — Structured Extraction (LLM Call 1)

Send the raw text to the LLM with a carefully designed prompt. The prompt instructs the model to return a structured JSON object containing specific fields. It must also return, for each field, the exact substring from the source text that produced the extraction. This substring is what gets matched back to a character offset for PDF highlighting.

**Fields that must be extracted:**

| Field | Description | Required |
|-------|-------------|----------|
| case_reference | Full case number as it appears on the document | Yes |
| court_name | Name of the court | Yes |
| bench_location | Circuit bench location if mentioned | No |
| order_date | Date of the order in ISO format | Yes |
| petitioner | Name of petitioner(s) | Yes |
| respondent | Name of respondent(s) | Yes |
| petitioner_type | Individual / Organization / Government | Yes |
| respondent_type | Individual / Organization / Government | Yes |
| case_type | Writ Petition / Civil Appeal / SLP / etc | Yes |
| key_directions | Array of direction objects, each with text and page reference | Yes |
| statutes_cited | Karnataka and central statutes referenced in the judgment | No |
| explicit_deadlines | Dates or timeframes mentioned in the directions | No |
| inferred_deadlines | Deadlines the AI calculates based on standard legal timeframes | Yes |
| nature_of_order | Mandamus / Prohibition / Declaration / Quashing / etc | No |
| compliance_required | Boolean — does this order require government action | Yes |
| appeal_consideration | Boolean — does this order warrant consideration for appeal | Yes |
| primary_subject | Land / Service Matter / Revenue / Education / etc | Yes |

For `key_directions`, each direction must be a separate object containing: the direction text, the source text from the PDF (verbatim substring), and a page number if determinable.

The LLM must not invent information. If a field cannot be found, it must return null for that field. Hallucinating case numbers or dates is a critical failure.

### Stage 3 — Confidence Scoring

After extraction, the system runs a confidence scoring pass. For each extracted field:

- Compare the extracted value against the source text (does the extracted value actually appear in or near the source substring?).
- Check for internal consistency (does the order date make sense given the case reference format? Does the petitioner name appear in the parties section?).
- Assign a confidence level: high (90%+), medium (70–89%), low (below 70%).
- Any field where the source substring cannot be found in the original PDF text automatically gets low confidence.

This confidence scoring is a deterministic rule-based check, not another LLM call. It runs on the server immediately after the extraction JSON is returned.

### Stage 4 — Action Plan Generation (LLM Call 2)

Send the extracted JSON (from Stage 2) plus a Karnataka-specific legal context to a second LLM call. This call does not see the PDF text again — it only sees the structured JSON. This separation is intentional: it ensures the action plan is based on verified extracted facts, not the LLM re-reading the document.

**The context provided to the LLM in this call includes:**

- The limitation period rules for Karnataka: 90 days to file a Letters Patent Appeal, 30 days for an intra-court appeal, standard compliance expectations.
- The list of Karnataka government departments and their typical subject matter jurisdictions.
- The current date (so deadline calculations are accurate).

**The action plan JSON returned must contain:**

| Field | Description |
|-------|-------------|
| action_type | COMPLY / APPEAL / APPEAL_AND_COMPLY / NO_ACTION_REQUIRED |
| priority | HIGH / MEDIUM / LOW |
| responsible_department | Primary department that must act |
| responsible_department_secondary | Secondary department if multiple are involved |
| appeal_window_deadline | Computed date: order_date + 90 days |
| compliance_deadline | If an explicit deadline was found, use it. If inferred, state the inference |
| compliance_deadline_type | EXPLICIT / INFERRED |
| action_items | Array of specific steps the department must take |
| recommended_first_action | The single most important immediate step |
| legal_summary | 3–4 sentence plain language summary of what the court ordered |
| risk_if_no_action | What happens if the deadline is missed — for APPEAL this is "right to appeal permanently lost" |

For `action_items`, each item must have: title, description, deadline, responsible_party, and status (always starts as PENDING).

### Stage 5 — Source Offset Mapping

After both LLM calls are done, the system runs an offset mapping step. For each direction in `key_directions` and each source substring returned by the LLM, the system searches the raw PDF text for that substring and records its start and end character position.

These offsets are stored alongside the extracted data. The Verification screen frontend uses these offsets to call PDF.js's highlight API, which scrolls the PDF to the right page and highlights the relevant text in yellow.

This is what makes the "click a field → PDF highlights the source" feature work. Without accurate offsets, this feature fails. The offset mapping must be fuzzy-matched (the LLM sometimes returns slightly paraphrased source text, not verbatim). The system should use a similarity threshold: if the returned source substring matches the PDF text at 85%+ similarity, accept the match and record the offset.

---

## 5. Data That Must Be Stored

Every entity below represents a distinct record in the system. What they contain matters for the whole system to work correctly.

### Case Record

The master record for each judgment. Contains: case reference, court, order date, upload timestamp, uploaded by, source (manual upload or CIS API auto-fetch), PDF file reference, raw extracted text reference, current status (PROCESSING / AWAITING_REVIEW / VERIFIED / REJECTED / COMPLIANT / OVERDUE), and the assigned department.

Status transitions are: PROCESSING → AWAITING_REVIEW → VERIFIED → COMPLIANT or OVERDUE. A REJECTED case returns to AWAITING_REVIEW if re-submitted. No other transitions are permitted.

### Extraction Record

Linked to a Case Record. Contains: all extracted fields (as described in Stage 2), each with its value, source substring, character offset (start and end), and confidence level. Also stores the LLM reasoning trace as a text blob. Also stores the raw JSON returned by the LLM, exactly as returned, before any processing — this is for debugging and auditing.

### Action Plan Record

Linked to a Case Record. Contains: all action plan fields (as described in Stage 4), and the array of action items. Each action item has its own status that can be updated independently.

### Verification Record

Linked to a Case Record. Records the verification decision: approved or rejected, by whom, at what timestamp. If rejected, stores the rejection reason. If approved, records which fields were edited (before and after values), which fields were flagged, and the officer's overall confidence assessment.

### Audit Log Entry

Every state change in the system creates an audit log entry. An audit log entry contains: timestamp, event type (PDF_UPLOADED / EXTRACTION_COMPLETE / FIELD_EDITED / FIELD_FLAGGED / RECORD_APPROVED / RECORD_REJECTED / ACTION_ITEM_UPDATED / IAS_BRIEF_GENERATED / etc.), case reference, actor (officer ID or "SYSTEM" for automated events), and a before/after snapshot of whatever changed.

Audit log entries are immutable. They can never be edited or deleted.

---

## 6. The Audit Trail — Non-Negotiable

The audit trail shown in Screen 4 of your UI (right panel) is not cosmetic. It is the accountability layer that makes this system deployable in a government context.

Every event must be captured automatically. Officers must not have to manually log actions. The system captures:

- When the PDF arrived and from where (manual or CIS API).
- When each pipeline stage completed.
- When the verification screen was opened (and by whom).
- Every field the officer looked at (click-to-highlight counts as a view event).
- Every field that was edited, with full before/after.
- Every field that was flagged.
- The final approve/reject decision.
- When the action plan was first viewed by a decision maker.
- Every status update to an action item.
- Every time the IAS Brief was generated.

The audit trail for your Compliance screen shows entries like "Department Notified", "Officer Reviewed", "AI Extracted", "File Created" — these are exactly the kinds of events the system must capture automatically and display in chronological reverse order (most recent first).

---

## 7. Dashboard Logic — Trusted Data Only

The dashboard's Active Compliance Track table must enforce these rules strictly:

**Only show cases where status = VERIFIED or COMPLIANT or OVERDUE.** Cases in PROCESSING or AWAITING_REVIEW do not appear in this table. They are counted in the "Pending Review" metric but not shown in the track.

**Countdown calculation:** The deadline shown is always the most urgent deadline for that case. If a case has both an appeal window (order_date + 90 days) and an explicit compliance deadline (e.g., "comply within 6 weeks"), show whichever is sooner. The countdown must reflect actual calendar days remaining as of the current moment — it must be recomputed on each page load, not stored.

**Status color rules:**
- Green (Verified/Compliant): action has been taken, no deadline pressure.
- Amber: deadline is more than 15 days away.
- Red (Overdue or Urgent): deadline is 15 days or fewer away.
- The word "Overdue" appears when the deadline has passed and no action status update has been recorded.

**Department filter:** The dashboard must support filtering the Active Compliance Track by department. The department shown (Revenue, PWD, Agriculture in your UI) is the `responsible_department` field from the action plan record.

**The four top metric cards:**
- Urgent Appeals: count of verified cases where appeal_window_deadline is ≤ 15 days from today.
- Pending Review: count of cases with status = AWAITING_REVIEW.
- Compliant Docs: count of cases where all action items are marked COMPLETED.
- AI Confidence: rolling average of the highest-confidence extraction across all verified cases this calendar month.

---

## 8. Notification & Alert System

The backend must send alerts at specific trigger points. These can be in-app alerts (the bell icon in your navbar) and optionally email.

**Triggers that must send an alert:**

| Event | Who gets alerted | Message |
|-------|-----------------|---------|
| New PDF auto-fetched from CIS API | All Reviewing Officers for that department | "New judgment arrived: [Case Ref]. Ready for review." |
| Extraction complete (manual upload) | The officer who uploaded | "AI extraction complete for [Case Ref]. Please verify." |
| AI flags a low-confidence field | The Reviewing Officer | "Low confidence detected on [Field] in [Case Ref]. Manual review required." |
| Record approved | Department Head / Decision Maker | "Case [Case Ref] verified and ready for action." |
| 30 days remaining on appeal window | Department Secretary | "Appeal window closes in 30 days: [Case Ref]." |
| 15 days remaining on any deadline | Department Secretary + Head | "URGENT: Deadline in 15 days for [Case Ref] — [action required]." |
| 7 days remaining | Everyone in department chain | "CRITICAL: 7 days to deadline on [Case Ref]." |
| Deadline passed with no action | Everyone in department chain | "OVERDUE: [Case Ref] has passed its deadline with no recorded action." |

The 30/15/7 day alerts are generated by a scheduled job that runs every day at a fixed time (e.g., 7 AM IST) and checks all VERIFIED cases for approaching deadlines.

---

## 9. Karnataka-Specific Rules

These rules must be hardcoded in the backend logic — they are not inferred by AI, they are deterministic rules that the backend applies.

**Limitation periods (hardcoded, not AI-inferred):**
- Letters Patent Appeal from a Single Judge: 30 days.
- Appeal to Division Bench: 90 days (with condonation possible, but system alerts at 90 days as hard limit).
- Supreme Court SLP: 90 days from HC judgment.
- Contempt proceedings for non-compliance: typically filed within 1 year, but system alerts at 6 months.

When `appeal_consideration = true` in the action plan, the system must automatically set `appeal_window_deadline = order_date + 90 days` and create a corresponding action item: "Consult Law Department on feasibility of appeal."

**Department mapping (hardcoded subject-matter → department):**
- Land acquisition, survey, mutation, RTC records → Revenue Department
- Roads, bridges, government buildings → Public Works Department (PWD)
- Farmers, agricultural subsidies, land use → Agriculture Department
- Government employee service matters → DPAR (Department of Personnel and Administrative Reforms)
- Education, schools, teacher appointments → Department of Public Instruction
- Welfare schemes, reservations → Social Welfare Department
- Urban development, BBMP, BDA → Urban Development Department
- Environment, forests, wildlife → Forest, Ecology & Environment Department

The AI's suggested department is used as a starting point. The backend then cross-references the `primary_subject` field against this hardcoded map and flags any mismatch for the officer to resolve during verification.

**Kannada language handling:**
- All party names that appear in Kannada script in the PDF must be preserved in Kannada in the extraction. The system does not transliterate them — it stores both the Kannada version and any romanized version found in the document.
- The UI must support Kannada text display throughout (your UI already shows ಕನ್ನಡ support — the backend must pass Kannada strings correctly as UTF-8).
- The IAS Brief generation prompt must instruct the LLM to use plain Indian English that avoids legal jargon — appropriate for a non-specialist IAS officer who needs to understand quickly.

---

## 10. Edge Cases the Backend Must Handle

**Scanned PDFs with poor quality:** If OCR confidence (the OCR engine's own confidence metric) is below 60% for more than 30% of the text, the system must not proceed to LLM extraction. Instead, it must mark the job as "LOW_QUALITY_SCAN" and alert the officer to re-upload a better quality PDF or manually enter the case reference so it can be fetched from CIS.

**Multi-judgment PDFs:** Sometimes a single PDF contains orders for multiple cases (e.g., a batch hearing). The system must detect this: if the extraction finds more than one case reference number with different case IDs in the same document, it must split them and create separate Case Records for each. Alert the officer that the upload contained multiple judgments.

**Judgment with no directions:** Some judgments are purely procedural (adjournments, date extensions) and contain no directions requiring government action. If `key_directions` comes back empty and `compliance_required = false`, the system must auto-classify the case as "NO_ACTION_REQUIRED" and move it directly to a separate "Informational" status without requiring verification. It still appears in the audit trail but never reaches the action dashboard.

**Duplicate uploads:** If the same PDF is uploaded twice (same case reference number already exists in the system), the system must detect this and alert the officer. It must not create a duplicate Case Record. It should ask: "This case already exists with status [X]. Do you want to re-process it?" Re-processing replaces the extraction but preserves the audit trail.

**CIS API unavailability:** If the CIS API is down and a case cannot be auto-fetched, the system must queue the fetch for retry (with exponential backoff: retry after 5 min, 15 min, 1 hour). If unavailable for 4 hours, alert the system administrator.

**Appeal window already expired:** If the `order_date` is more than 90 days in the past when the PDF is first ingested, the system must immediately flag this as "APPEAL_WINDOW_EXPIRED" in the action plan and create a high-priority alert. The responsible officer must be notified that the appeal option no longer exists. This is a critical compliance failure the system is specifically designed to prevent in future.

**Very large PDFs:** Judgments above 100 pages must be chunked before LLM processing. The chunking must be page-aware — never split mid-sentence. The operative directions are typically in the last 20% of a judgment. The backend should prioritize extracting the final section first, then fill in case metadata from the header pages.

---

## Summary: What Gets Built, In What Order

**Phase 1 — Core pipeline (must work perfectly):**
1. PDF upload and storage
2. OCR for scanned PDFs (English + Kannada)
3. LLM extraction call with structured JSON output
4. Confidence scoring (rule-based)
5. Character offset mapping for PDF highlighting
6. LLM action plan generation call
7. Verification screen data serving (fields + offsets + reasoning trace)
8. Approve/Reject with audit logging
9. Dashboard serving verified records only

**Phase 2 — Operational features (needed for demo and deployment):**
1. CIS API integration for auto-fetch
2. Deadline countdown and alert system
3. IAS Brief generation on demand
4. Department notification on approval
5. Audit trail screen
6. Multi-case PDF detection and splitting

**Phase 3 — Nice to have (do not build during hackathon):**
1. Role-based access control with multi-level hierarchy
2. Legal precedent database lookup
3. Bulk case processing
4. Export to PDF/CSV
5. Integration with DPAR HR database for officer name lookup

---

*Document version: 1.0 — NyayaSetu Hackathon Specification*
*Prepared for: Karnataka e-Governance Hackathon, Theme 11*