import type {
  CalendarEventItem,
  SampleEmail,
  SheetDataset,
} from '../src/types/nexa.ts';

/**
 * Sample datasets served ONLY as explicitly labeled previews when external
 * Gmail / Google Sheets / Google Calendar MCP credentials are not configured.
 */
export const SAMPLE_EMAILS: SampleEmail[] = [
  {
    id: 'msg-101',
    sender: 'Claire Bennett',
    senderEmail: 'c.bennett@northwindops.example',
    subject: 'Q4 Automation Rollout — Approval Needed Before Friday',
    preview: 'Sharing the updated deployment checklist for the finance invoice triage workflow.',
    body: 'Hi team,\n\nSharing the updated deployment checklist for the finance invoice triage workflow. Operations signed off on the retry policy, and we only need confirmation on the retention window (30 vs. 90 days) before enabling the scheduled trigger on Friday.\n\nBest,\nClaire',
    date: 'Today, 09:14 AM',
    unread: true,
    category: 'Operations',
  },
  {
    id: 'msg-102',
    sender: 'Daniel Ortiz',
    senderEmail: 'dortiz@meridianpartners.example',
    subject: 'Follow-up: API Rate Limits & MCP Endpoint Spec',
    preview: 'Thanks for walking through the tool schemas yesterday. Could you share the staging URL?',
    body: 'Thanks for walking through the tool schemas yesterday. Our platform team finished reviewing the JSON Schema definitions for Gmail and Calendar MCP adapters. Could you share the staging URL and webhook verification header name once ready?\n\nRegards,\nDaniel',
    date: 'Today, 08:02 AM',
    unread: true,
    category: 'Client',
  },
  {
    id: 'msg-103',
    sender: 'Finance Desk',
    senderEmail: 'billing@cloudinfra.example',
    subject: 'Monthly Infrastructure Invoice #INV-2026-1142',
    preview: 'Your November compute and API gateway statement totaling $1,420.50 is ready.',
    body: 'Hello,\n\nYour November compute and API gateway statement totaling $1,420.50 is ready for review. Usage was down 6.4% compared to October following workflow caching updates. Auto-pay is scheduled for December 28.\n\nThank you,\nFinance Desk',
    date: 'Yesterday, 05:40 PM',
    unread: true,
    category: 'Finance',
  },
  {
    id: 'msg-104',
    sender: 'Hannah Kim',
    senderEmail: 'h.kim@nexa-internal.example',
    subject: 'Weekly Sprint Notes & Connector Roadmap',
    preview: 'Notes from Tuesday sync: Sheets batch reader shipped to staging, Calendar conflicts next.',
    body: 'Quick recap from Tuesday sync:\n- Sheets batch reader passed integration tests on staging.\n- Calendar conflict detection moves to next sprint.\n- Please review the updated onboarding copy by Thursday afternoon.\n\nThanks,\nHannah',
    date: 'Yesterday, 02:18 PM',
    unread: false,
    category: 'Inbox',
  },
  {
    id: 'msg-105',
    sender: 'Lucas Meyer',
    senderEmail: 'l.meyer@verveanalytics.example',
    subject: 'Data Quality Check — Regional Sales Sheet',
    preview: 'Two rows in the EMEA tab appear to have currency symbols inside numeric columns.',
    body: 'Hi,\n\nOur automated import flagged two rows in the EMEA tab of the Q4 Regional Sales sheet where currency symbols were pasted inside numeric cells. Once cleaned, the weekly dashboard rollup will refresh automatically.\n\nBest,\nLucas',
    date: 'Dec 17, 11:05 AM',
    unread: false,
    category: 'Operations',
  },
];

export const SAMPLE_SHEETS: SheetDataset[] = [
  {
    id: 'sheet-q4-revenue',
    name: 'Q4 Regional Pipeline & Revenue',
    tabName: 'Q4_Summary',
    updatedAt: 'Sample snapshot · Dec 18, 2026',
    columns: ['Region', 'Deals', 'Pipeline ($)', 'Closed ($)', 'Win Rate (%)', 'Owner'],
    rows: [
      { Region: 'North America', Deals: 38, 'Pipeline ($)': 420000, 'Closed ($)': 186500, 'Win Rate (%)': 34.2, Owner: 'C. Bennett' },
      { Region: 'EMEA', Deals: 29, 'Pipeline ($)': 315000, 'Closed ($)': 142000, 'Win Rate (%)': 31.8, Owner: 'L. Meyer' },
      { Region: 'Asia Pacific', Deals: 24, 'Pipeline ($)': 268000, 'Closed ($)': 119400, 'Win Rate (%)': 36.5, Owner: 'H. Kim' },
      { Region: 'Latin America', Deals: 14, 'Pipeline ($)': 128000, 'Closed ($)': 49200, 'Win Rate (%)': 28.4, Owner: 'D. Ortiz' },
      { Region: 'Nordics', Deals: 11, 'Pipeline ($)': 94000, 'Closed ($)': 44800, 'Win Rate (%)': 39.1, Owner: 'E. Holm' },
    ],
  },
  {
    id: 'sheet-automation-savings',
    name: 'Workflow Automation ROI Tracker',
    tabName: 'Hours_Saved',
    updatedAt: 'Sample snapshot · Dec 17, 2026',
    columns: ['Workflow', 'Department', 'Runs / Week', 'Avg Minutes Saved', 'Weekly Hours'],
    rows: [
      { Workflow: 'Inbox Triage & Drafts', Department: 'Operations', 'Runs / Week': 140, 'Avg Minutes Saved': 4.5, 'Weekly Hours': 10.5 },
      { Workflow: 'Invoice CSV Normalization', Department: 'Finance', 'Runs / Week': 62, 'Avg Minutes Saved': 8.0, 'Weekly Hours': 8.3 },
      { Workflow: 'Meeting Brief Generator', Department: 'Sales', 'Runs / Week': 48, 'Avg Minutes Saved': 6.0, 'Weekly Hours': 4.8 },
      { Workflow: 'Support Ticket Classification', Department: 'Support', 'Runs / Week': 210, 'Avg Minutes Saved': 2.5, 'Weekly Hours': 8.8 },
    ],
  },
];

function formatFutureDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

export const SAMPLE_EVENTS: CalendarEventItem[] = [
  {
    id: 'evt-1',
    title: 'Weekly Automation Architecture Sync',
    date: formatFutureDate(0),
    startTime: '10:30',
    endTime: '11:15',
    attendees: ['Hannah Kim', 'Claire Bennett'],
    location: 'Room 4B / Video Call',
    description: 'Review MCP tool retry handling and staging rollout dates.',
    isSample: true,
  },
  {
    id: 'evt-2',
    title: 'Meridian Partners API Spec Review',
    date: formatFutureDate(1),
    startTime: '14:00',
    endTime: '14:45',
    attendees: ['Daniel Ortiz', 'Platform Engineering'],
    location: 'Video Call',
    description: 'Walk through OAuth callback scopes and webhook verification.',
    isSample: true,
  },
  {
    id: 'evt-3',
    title: 'Q4 Pipeline Forecast Check-in',
    date: formatFutureDate(2),
    startTime: '09:30',
    endTime: '10:00',
    attendees: ['Lucas Meyer', 'Finance Lead'],
    location: 'Executive Bridge',
    description: 'Reconcile regional spreadsheet rollup prior to board deck.',
    isSample: true,
  },
  {
    id: 'evt-4',
    title: 'Customer Support Workflow Retro',
    date: formatFutureDate(4),
    startTime: '15:30',
    endTime: '16:15',
    attendees: ['Support Ops Team'],
    location: 'Video Call',
    description: 'Measure accuracy of ticket routing prompts over the past 14 days.',
    isSample: true,
  },
];
