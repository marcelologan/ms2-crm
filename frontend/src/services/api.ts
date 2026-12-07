import type {
  AuthSession,
  CreateLeadInteractionPayload,
  CreateLeadPayload,
  CreateSellerPayload,
  CurrentUser,
  DashboardMetrics,
  LeadInteraction,
  LeadStage,
  LeadStageHistoryEntry,
  LeadSummary,
  TeamMember,
  UpdateLeadPayload,
  UserRole
} from '../types/domain';

export interface ApiHealthResponse {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  timestamp: string;
  latencyMs?: number;
  error?: string;
}

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3333/api';

const SESSION_STORAGE_KEY = 'ms2_crm_session';

let unauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    return atob(padded);
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return true;
  }

  const decodedJson = decodeBase64Url(parts[1]);
  if (!decodedJson) {
    return true;
  }

  try {
    const payload = JSON.parse(decodedJson) as Record<string, unknown>;
    if (typeof payload.exp !== 'number') {
      return false;
    }

    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function isValidRole(value: unknown): value is UserRole {
  return value === 'GESTOR' || value === 'VENDEDOR';
}

function isValidStoredUser(value: unknown): value is CurrentUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.email === 'string' &&
    isValidRole(candidate.role)
  );
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      !isValidStoredUser(parsed.user)
    ) {
      clearSession();
      return null;
    }

    if (isJwtExpired(parsed.token)) {
      clearSession();
      return null;
    }

    return {
      token: parsed.token,
      user: parsed.user
    };
  } catch {
    clearSession();
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  skipUnauthorizedRedirect?: boolean;
}

async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    token,
    skipUnauthorizedRedirect = false
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json'
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const resolvedToken = token ?? getStoredSession()?.token ?? null;
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique se o backend está em execução.',
      0
    );
  }

  let responsePayload: unknown = null;
  if (response.status !== 204) {
    try {
      responsePayload = await response.json();
    } catch {
      responsePayload = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedRedirect) {
      clearSession();
      unauthorizedHandler?.();
    }

    const message =
      typeof responsePayload === 'object' &&
      responsePayload !== null &&
      'message' in responsePayload &&
      typeof (responsePayload as Record<string, unknown>).message === 'string'
        ? ((responsePayload as Record<string, unknown>).message as string)
        : 'Erro ao processar solicitação.';

    throw new ApiError(message, response.status);
  }

  return responsePayload as T;
}

export async function checkApiHealth(): Promise<ApiHealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    headers: {
      Accept: 'application/json'
    }
  });

  const data = (await response.json()) as ApiHealthResponse;
  return data;
}

export async function loginRequest(
  email: string,
  password: string
): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/login', {
    method: 'POST',
    body: { email, password },
    skipUnauthorizedRedirect: true
  });
}

export async function listUsersRequest(role?: UserRole): Promise<TeamMember[]> {
  const query = role ? `?role=${encodeURIComponent(role)}` : '';
  return apiRequest<TeamMember[]>(`/users${query}`);
}

export async function createUserRequest(
  payload: CreateSellerPayload
): Promise<TeamMember> {
  return apiRequest<TeamMember>('/users', {
    method: 'POST',
    body: payload
  });
}

export async function updateUserStatusRequest(
  userId: number,
  isActive: boolean
): Promise<TeamMember> {
  return apiRequest<TeamMember>(`/users/${userId}/status`, {
    method: 'PATCH',
    body: { isActive }
  });
}

export interface ListLeadsParams {
  stage?: LeadStage;
  ownerId?: number;
  search?: string;
}

export async function listLeadsRequest(
  params: ListLeadsParams = {}
): Promise<LeadSummary[]> {
  const searchParams = new URLSearchParams();

  if (params.stage) {
    searchParams.set('stage', params.stage);
  }
  if (params.ownerId !== undefined) {
    searchParams.set('ownerId', String(params.ownerId));
  }
  if (params.search?.trim()) {
    searchParams.set('search', params.search.trim());
  }

  const query = searchParams.toString();
  return apiRequest<LeadSummary[]>(`/leads${query ? `?${query}` : ''}`);
}

export async function createLeadRequest(
  payload: CreateLeadPayload
): Promise<LeadSummary> {
  return apiRequest<LeadSummary>('/leads', {
    method: 'POST',
    body: payload
  });
}

export async function updateLeadRequest(
  leadId: number,
  payload: UpdateLeadPayload
): Promise<LeadSummary> {
  return apiRequest<LeadSummary>(`/leads/${leadId}`, {
    method: 'PATCH',
    body: payload
  });
}

export async function updateLeadOwnerRequest(
  leadId: number,
  ownerId: number
): Promise<LeadSummary> {
  return apiRequest<LeadSummary>(`/leads/${leadId}/owner`, {
    method: 'PATCH',
    body: { ownerId }
  });
}

export async function deleteLeadRequest(leadId: number): Promise<void> {
  await apiRequest<undefined>(`/leads/${leadId}`, {
    method: 'DELETE'
  });
}

export interface UpdateLeadStagePayload {
  stage: LeadStage;
  lossReason?: string | null;
}

export async function updateLeadStageRequest(
  leadId: number,
  payload: UpdateLeadStagePayload
): Promise<LeadSummary> {
  return apiRequest<LeadSummary>(`/leads/${leadId}/stage`, {
    method: 'PATCH',
    body: payload
  });
}

export async function listLeadInteractionsRequest(
  leadId: number
): Promise<LeadInteraction[]> {
  return apiRequest<LeadInteraction[]>(`/leads/${leadId}/interactions`);
}

export async function createLeadInteractionRequest(
  leadId: number,
  payload: CreateLeadInteractionPayload
): Promise<LeadInteraction> {
  return apiRequest<LeadInteraction>(`/leads/${leadId}/interactions`, {
    method: 'POST',
    body: payload
  });
}

export async function listLeadStageHistoryRequest(
  leadId: number
): Promise<LeadStageHistoryEntry[]> {
  return apiRequest<LeadStageHistoryEntry[]>(`/leads/${leadId}/stage-history`);
}

export async function getDashboardMetricsRequest(
  ownerId?: number
): Promise<DashboardMetrics> {
  const searchParams = new URLSearchParams();

  if (ownerId !== undefined) {
    searchParams.set('ownerId', String(ownerId));
  }

  const query = searchParams.toString();
  return apiRequest<DashboardMetrics>(
    `/dashboard/metrics${query ? `?${query}` : ''}`
  );
}
