export type ApiRuntime = {
  token: string | null;
  tenantId: string | null;
};

const runtime: ApiRuntime = {
  token: null,
  tenantId: null,
};

export function setApiRuntime(next: Partial<ApiRuntime>) {
  runtime.token = next.token === undefined ? runtime.token : next.token;
  runtime.tenantId = next.tenantId === undefined ? runtime.tenantId : next.tenantId;
}

export function getApiRuntime(): ApiRuntime {
  return { ...runtime };
}

export function buildApiHeaders(input: ApiRuntime): Record<string, string> {
  const headers: Record<string, string> = {
    'ngrok-skip-browser-warning': 'true',
  };
  const token = input.token?.trim();
  const tenantId = input.tenantId?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (tenantId) headers['x-tenant-id'] = tenantId;
  return headers;
}
