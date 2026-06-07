import axios from 'axios';
import {
  MOCK_STATS,
  MOCK_DONORS,
  MOCK_REQUESTS,
  BLOOD_GROUP_DISTRIBUTION,
  RISK_DISTRIBUTION,
  matchDonorsForRequest,
} from '../data/mockData';
import { filterDonorsWithBloodGroup } from '../utils/donorFilters';

// Mock only when explicitly enabled — avoids BOM/undefined env vars defaulting to mock.
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const API_URL = (import.meta.env.VITE_API_URL || '').trim();

const client = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

function delay(ms = 400) {
  return new Promise((r) => setTimeout(r, ms));
}

export function isMockMode() {
  return USE_MOCK || !API_URL;
}

export async function getStats() {
  if (isMockMode()) {
    await delay(300);
    return MOCK_STATS;
  }
  const { data } = await client.get('/stats');
  return data;
}

const PATIENTS_CACHE_PREFIX = 'raktmitra_patients_';
const PATIENTS_CACHE_TTL_MS = 120_000;

function readPatientsCache(days) {
  try {
    const raw = sessionStorage.getItem(`${PATIENTS_CACHE_PREFIX}${days}`);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    if (Date.now() - ts > PATIENTS_CACHE_TTL_MS) return null;
    return data;
  } catch {
    return null;
  }
}

function writePatientsCache(days, data) {
  try {
    sessionStorage.setItem(
      `${PATIENTS_CACHE_PREFIX}${days}`,
      JSON.stringify({ ts: Date.now(), data }),
    );
  } catch {
    /* quota / private mode */
  }
}

export function getCachedPatients(days = 30) {
  return readPatientsCache(days);
}

export async function getPatients(days = 30) {
  if (isMockMode()) {
    await delay(400);
    return { patients: [], summary: { total_patients: 0, critical_count: 0, broken_bridge_pairs: 0 } };
  }
  const { data } = await client.get('/patients', { params: { days } });
  writePatientsCache(days, data);
  return data;
}

export async function getPatientsAtRisk(days = 7) {
  if (isMockMode()) {
    await delay(350);
    return { patients: [], summary: { critical_count: 0 } };
  }
  const { data } = await client.get('/patients/at-risk', { params: { days } });
  return data;
}

const OVERVIEW_CACHE_KEY = 'raktmitra_overview';
const OVERVIEW_CACHE_TTL_MS = 120_000;

function readOverviewCache() {
  try {
    const raw = sessionStorage.getItem(OVERVIEW_CACHE_KEY);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    if (Date.now() - ts > OVERVIEW_CACHE_TTL_MS) return null;
    return data;
  } catch {
    return null;
  }
}

function writeOverviewCache(data) {
  try {
    sessionStorage.setItem(OVERVIEW_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    /* quota / private mode */
  }
}

export function getCachedOverview() {
  return readOverviewCache();
}

export async function getOverview(highRiskLimit = 10) {
  if (isMockMode()) {
    await delay(350);
    const donors = [...MOCK_DONORS]
      .filter((d) => d.risk_label === 'HIGH')
      .sort((a, b) => b.risk_score - a.risk_score)
      .slice(0, highRiskLimit);
    return {
      stats: MOCK_STATS,
      bloodGroups: BLOOD_GROUP_DISTRIBUTION,
      riskDistribution: RISK_DISTRIBUTION,
      highRiskDonors: filterDonorsWithBloodGroup(donors),
    };
  }
  const { data } = await client.get('/stats/overview', {
    params: { high_risk_limit: highRiskLimit },
  });
  const overview = {
    ...data,
    highRiskDonors: filterDonorsWithBloodGroup(data.highRiskDonors || []),
  };
  writeOverviewCache(overview);
  return overview;
}

export async function createDonor(payload) {
  if (isMockMode()) {
    await delay(700);
    const today = new Date().toISOString().split('T')[0];
    const donor = {
      user_id: `mock-${Date.now().toString(16)}${'0'.repeat(48)}`.slice(0, 64),
      blood_group: payload.blood_group,
      role: payload.role || 'Guest',
      donor_type: payload.donor_type || 'Guest',
      gender: payload.gender || '',
      user_donation_active_status: payload.user_donation_active_status || 'Active',
      eligibility_status: payload.eligibility_status || 'eligible',
      donations_till_date: payload.donations_till_date ?? 0,
      total_calls: 0,
      calls_to_donations_ratio: 0,
      registration_date: today,
      next_eligible_date: payload.next_eligible_date || today,
      risk_score: 0.15,
      risk_label: 'LOW',
      last_scored_at: new Date().toISOString(),
      onboarded_at: new Date().toISOString(),
    };
    MOCK_DONORS.unshift(donor);
    MOCK_STATS.totalDonors += 1;
    if (donor.eligibility_status === 'eligible') MOCK_STATS.eligibleCount += 1;
    if (donor.user_donation_active_status === 'Active') MOCK_STATS.activeDonors += 1;
    return { donor, sms_sent: true, sms: { sent: true, demo_note: 'Mock welcome SMS' } };
  }
  const { data } = await client.post('/donors', payload);
  return data;
}

export async function getDonors(params = {}) {
  if (isMockMode()) {
    await delay(350);
    let list = [...MOCK_DONORS];
    if (params.blood_group) {
      list = list.filter((d) => d.blood_group === params.blood_group);
    }
    if (params.risk_label) {
      list = list.filter((d) => d.risk_label === params.risk_label);
    }
    if (params.eligibility_status) {
      list = list.filter((d) => d.eligibility_status === params.eligibility_status);
    }
    if (params.active_status) {
      list = list.filter((d) => d.user_donation_active_status === params.active_status);
    }
    return { donors: filterDonorsWithBloodGroup(list), total: filterDonorsWithBloodGroup(list).length };
  }
  const { data } = await client.get('/donors', {
    params: { limit: 50, offset: 0, ...params },
  });
  const donors = filterDonorsWithBloodGroup(data.donors || []);
  return { ...data, donors, total: data.total ?? donors.length };
}

export async function getHighRiskDonors(limit = 10) {
  if (isMockMode()) {
    await delay(300);
    const donors = [...MOCK_DONORS]
      .filter((d) => d.risk_label === 'HIGH')
      .sort((a, b) => b.risk_score - a.risk_score)
      .slice(0, limit);
    return { donors: filterDonorsWithBloodGroup(donors) };
  }
  const { data } = await client.get('/donors/high-risk', { params: { limit } });
  const donors = filterDonorsWithBloodGroup(data.donors || []);
  return { ...data, donors };
}

export async function getBloodGroupDistribution() {
  if (isMockMode()) {
    await delay(200);
    return BLOOD_GROUP_DISTRIBUTION;
  }
  const { data } = await client.get('/stats/blood-groups');
  return data;
}

export async function getRiskDistribution() {
  if (isMockMode()) {
    await delay(200);
    return RISK_DISTRIBUTION;
  }
  const { data } = await client.get('/stats/risk-distribution');
  return data;
}

export async function getRequests() {
  if (isMockMode()) {
    await delay(250);
    return { requests: MOCK_REQUESTS };
  }
  const { data } = await client.get('/requests');
  return data;
}

export async function createRequest(payload) {
  if (isMockMode()) {
    await delay(500);
    const request = {
      request_id: `req-${Date.now()}`,
      priority: 'urgent',
      city: 'Hyderabad',
      ...payload,
      status: 'open',
      created_at: new Date().toISOString(),
    };
    MOCK_REQUESTS.unshift(request);
    const matched = matchDonorsForRequest(payload.blood_type);
    return { request, matched_donors: matched };
  }
  const { data } = await client.post('/requests', payload);
  return {
    ...data,
    matched_donors: filterDonorsWithBloodGroup(data.matched_donors || []).slice(0, 10),
  };
}

export async function getRequestDonors(requestId) {
  if (isMockMode()) {
    await delay(400);
    const req = MOCK_REQUESTS.find((r) => r.request_id === requestId);
    if (!req) return { matched_donors: [] };
    return { matched_donors: matchDonorsForRequest(req.blood_type) };
  }
  const { data } = await client.get(`/requests/${requestId}/donors`);
  return data;
}

export async function runScoring() {
  if (isMockMode()) {
    await delay(1200);
    return { status: 'completed', scored: MOCK_STATS.totalDonors, message: 'Mock scoring complete' };
  }
  const { data } = await client.post('/score');
  return data;
}

export async function getDonorImpact(donorId) {
  if (isMockMode()) {
    await delay(700);
    const donor = MOCK_DONORS.find((d) => d.user_id === donorId) || MOCK_DONORS[0];
    const donations = donor?.donations_till_date ?? 3;
    return {
      donor_id: donorId,
      donor_ref: `…${String(donorId).slice(-8)}`,
      tier: { code: donations >= 8 ? 'GLADIATOR' : 'HERO', label: donations >= 8 ? 'Gladiator' : 'Hero', donations },
      story: `This donor has given ${donations} times — likely supporting ${donations}–${donations * 2} thalassemia patients across Blood Warriors care journeys. Their ${donor?.blood_group || 'O Positive'} donations keep bridge pairs stable when transfusions are due.`,
      sms_snippet: `Namaste! ${donations} donations strong. Your impact saves lives — Blood Warriors needs you again. - RaktMitra`,
      facts: {
        donations_till_date: donations,
        patients_supported_range: [donations, donations * 2],
        bridge_pairs: donor?.role === 'Bridge Donor' ? [{ patient_id: 'BW-P001', urgency_display: '5 days', is_sole_eligible_same_blood: false }] : [],
      },
      source: 'Mock impact passport',
    };
  }
  const { data } = await client.get(`/donors/${donorId}/impact`);
  return data;
}

export async function previewOutreachSms(payload) {
  if (isMockMode()) {
    await delay(600);
    const id = payload.donor_id?.slice(-8) || 'demo';
    const ctx = payload.context === 'urgency' ? 'urgent blood need' : 'retention';
    return {
      message: `Namaste! Blood Warriors misses you (ref …${id}). ${ctx} — your donation saves lives. Reply if you can help. - RaktMitra`,
      char_count: 120,
      max_chars: 155,
      donor_ids: payload.donor_id ? [payload.donor_id] : [],
      demo_note: 'Mock preview — configure Twilio on Lambda for live SMS.',
    };
  }
  const { data } = await client.post('/outreach/preview', payload);
  return data;
}

export async function sendOutreachSms(payload) {
  if (isMockMode()) {
    await delay(800);
    return {
      sent: true,
      message: payload.message || 'Mock SMS sent to verified demo number.',
      demo_note: 'Mock mode — no Twilio call.',
    };
  }
  const { data } = await client.post('/outreach/send', payload);
  return data;
}

export async function sendChatMessage(message, sessionId, contextDonorIds = []) {
  if (isMockMode()) {
    await delay(800);
    return mockAgentResponse(message, sessionId, contextDonorIds);
  }
  const { data } = await client.post('/chat', {
    message,
    session_id: sessionId,
    context_donor_ids: contextDonorIds,
  });
  return {
    ...data,
    data: data.data ? filterDonorsWithBloodGroup(data.data) : data.data,
    patient_data: data.patient_data ?? null,
    table_kind: data.table_kind ?? null,
    response_type: data.response_type ?? (data.data?.length ? 'table' : 'text'),
  };
}

const OFF_TOPIC_REPLY =
  "I'm **RaktMitra**, your Blood Warriors coordinator assistant.\n\n" +
  'I can help with:\n' +
  '- **Donor risk & eligibility** by blood group\n' +
  '- **Patient transfusion timelines** and urgency\n' +
  '- **Bridge pair health** and backup coordination\n' +
  '- **SMS outreach** to high-risk donors\n\n' +
  'Please ask if you need help with any of these.';

function mockTableReply(count, kind) {
  const noun = kind === 'patients' ? 'patients' : 'donors';
  return (
    `Found **${count}** matching ${noun}. ` +
    'Check the **Query Results** panel on the right for the full table.'
  );
}

function mockAgentResponse(message, sessionId, contextDonorIds = []) {
  const q = message.toLowerCase();
  const inScope =
    /donor|blood|patient|bridge|risk|eligible|inactive|transfusion|sms|send|how many|show|list|top|positive|negative/.test(
      q
    );

  if (!inScope) {
    return {
      reply: OFF_TOPIC_REPLY,
      session_id: sessionId || crypto.randomUUID(),
      tool_calls: [],
      data: null,
      patient_data: null,
      table_kind: null,
      response_type: 'off_topic',
    };
  }

  if (q.includes('send sms') || q.includes('send msg') || q.includes('send message')) {
    const ids = contextDonorIds.length ? contextDonorIds : ['mock-donor'];
    return {
      reply: `SMS sent to demo verified number for donor ref(s) ${ids.map((id) => `…${String(id).slice(-8)}`).join(', ')}.`,
      session_id: sessionId || crypto.randomUUID(),
      tool_calls: ['send-donor-outreach'],
      data: null,
      patient_data: null,
      table_kind: null,
      response_type: 'text',
      sms_sent: true,
    };
  }

  if (q.includes('patient') || q.includes('transfusion') || q.includes('need blood')) {
    const patientRows = [
      {
        user_id: 'mock-p1',
        patient_id: 'BW-P001',
        blood_group: 'O Positive',
        urgency_display: '3 days',
        pair_health_score: 32,
        pair_health_tier: 'broken',
        pair_health_tier_label: 'Broken',
        coordination_level: 'CRITICAL',
        bridge_donor_id: 'DNR-MOCK01',
        bridge_donor_risk: 'HIGH',
        bridge_donor_can_donate: false,
      },
    ];
    return {
      reply: mockTableReply(patientRows.length, 'patients'),
      session_id: sessionId || crypto.randomUUID(),
      tool_calls: ['query-patient-transfusion'],
      data: null,
      patient_data: patientRows,
      table_kind: 'patients',
      response_type: 'table',
    };
  }

  let data = null;
  let reply = '';
  let tools = [];

  if (q.includes('o positive') || q.includes('o+')) {
    data = MOCK_DONORS.filter(
      (d) => d.blood_group === 'O Positive' && d.eligibility_status === 'eligible'
    ).slice(0, 5);
    reply = mockTableReply(data.length, 'donors');
    tools = ['query-eligible-donors'];
  } else if (q.includes('high risk') || q.includes('high-risk')) {
    data = MOCK_DONORS.filter((d) => d.risk_label === 'HIGH')
      .sort((a, b) => b.risk_score - a.risk_score)
      .slice(0, 5);
    reply = mockTableReply(data.length, 'donors');
    tools = ['query-high-risk'];
  } else if (q.includes('inactive')) {
    data = MOCK_DONORS.filter((d) => d.user_donation_active_status === 'Inactive').slice(0, 5);
    reply = mockTableReply(data.length, 'donors');
    tools = ['query-inactive'];
  } else if (q.includes('eligible') || q.includes('available')) {
    data = MOCK_DONORS.filter((d) => d.eligibility_status === 'eligible').slice(0, 5);
    reply = mockTableReply(data.length, 'donors');
    tools = ['query-eligible-donors'];
  } else if (q.includes('bridge')) {
    data = MOCK_DONORS.filter((d) => d.role === 'Bridge Donor').slice(0, 5);
    reply = mockTableReply(data.length, 'donors');
    tools = ['query-bridge'];
  } else {
    reply =
      `Across **${MOCK_STATS.totalDonors}** donors: **${MOCK_STATS.eligibleCount}** eligible, ` +
      `**${MOCK_STATS.highRiskCount}** high risk, **${MOCK_STATS.inactiveDonors}** inactive.\n\n` +
      'Try asking about **O Positive donors**, **high-risk donors**, or **patients needing transfusions**.';
  }

  return {
    reply,
    session_id: sessionId || crypto.randomUUID(),
    tool_calls: tools,
    data,
    patient_data: null,
    table_kind: data ? 'donors' : null,
    response_type: data ? 'table' : 'text',
  };
}
