import type { CatalogStatusInfo, MenuItem, Restaurant } from '../../src/types';
import {
  normalizeMcpMenuPayload,
  normalizeMcpRestaurantsPayload,
  parseMcpToolPayload,
} from './normalizer';
import {
  ALLOWED_MCP_READ_TOOLS,
  AllowedMcpReadTool,
  MenuQuery,
  OFFICIAL_SWIGGY_FOOD_MCP_URL,
  ProviderError,
  ProviderResult,
  RestaurantProvider,
  RestaurantQuery,
  SearchMenuQuery,
} from './types';

export interface SwiggyMcpConfig {
  endpoint: string;
  accessToken: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
  timeoutMs: number;
}

type FetchFn = typeof fetch;

function parseOptionalCoord(raw: string | undefined): number | undefined {
  if (!raw || !raw.trim()) return undefined;
  const num = Number(raw.trim());
  return Number.isFinite(num) ? num : undefined;
}

export function readSwiggyMcpConfigFromEnv(): SwiggyMcpConfig | null {
  const accessToken = process.env.SWIGGY_MCP_ACCESS_TOKEN?.trim() ?? '';
  if (!accessToken) return null;

  const endpoint = process.env.SWIGGY_MCP_URL?.trim() || OFFICIAL_SWIGGY_FOOD_MCP_URL;
  const timeoutRaw = Number(process.env.SWIGGY_MCP_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutRaw) && timeoutRaw >= 1000 && timeoutRaw <= 30000
      ? Math.round(timeoutRaw)
      : 8000;

  const addressId = process.env.SWIGGY_MCP_ADDRESS_ID?.trim() || undefined;
  const latitude = parseOptionalCoord(process.env.SWIGGY_MCP_LATITUDE);
  const longitude = parseOptionalCoord(process.env.SWIGGY_MCP_LONGITUDE);

  return {
    endpoint,
    accessToken,
    addressId,
    latitude,
    longitude,
    timeoutMs,
  };
}

function assertSafeSwiggyEndpoint(endpoint: string, allowCustomTestHost: boolean): void {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new ProviderError('NOT_CONFIGURED', 'Invalid SWIGGY_MCP_URL format.', 500);
  }

  if (allowCustomTestHost) {
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new ProviderError('NOT_CONFIGURED', 'MCP endpoint must use https or http.', 500);
    }
    return;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'mcp.swiggy.com') {
    throw new ProviderError(
      'NOT_CONFIGURED',
      'Only the official https://mcp.swiggy.com/food endpoint is allowed.',
      500
    );
  }
}

function buildLocationArgs(config: SwiggyMcpConfig): Record<string, string | number> {
  if (config.addressId) {
    return { addressId: config.addressId };
  }
  if (config.latitude !== undefined && config.longitude !== undefined) {
    return { latitude: config.latitude, longitude: config.longitude };
  }
  throw new ProviderError(
    'NOT_CONFIGURED',
    'Swiggy Food MCP requires SWIGGY_MCP_ADDRESS_ID or paired SWIGGY_MCP_LATITUDE and SWIGGY_MCP_LONGITUDE.',
    503
  );
}

/**
 * Parses Streamable HTTP MCP response body supporting both standard JSON
 * and SSE (`data: {...}`) framing.
 */
async function decodeStreamableHttpResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  const rawText = await response.text();
  if (!rawText.trim()) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP returned an empty response body.');
  }

  if (contentType.includes('text/event-stream')) {
    const dataLines = rawText
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter((line) => line && line !== '[DONE]');

    const lastPayload = dataLines[dataLines.length - 1];
    if (!lastPayload) {
      throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP event stream contained no JSON payload.');
    }
    try {
      return JSON.parse(lastPayload);
    } catch {
      throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP event stream contained invalid JSON.');
    }
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP returned invalid JSON.');
  }
}

export class SwiggyMcpAdapter implements RestaurantProvider {
  readonly name = 'Swiggy Food MCP (Read-Only)';
  readonly source = 'mcp' as const;

  private readonly config: SwiggyMcpConfig;
  private readonly fetchImpl: FetchFn;
  private readonly allowCustomTestHost: boolean;
  private requestCounter = 0;

  constructor(
    config: SwiggyMcpConfig,
    options?: { fetchImpl?: FetchFn; allowCustomTestHost?: boolean }
  ) {
    this.config = config;
    this.fetchImpl = options?.fetchImpl ?? fetch;
    this.allowCustomTestHost = Boolean(options?.allowCustomTestHost);
  }

  private hasLocation(): boolean {
    return Boolean(
      this.config.addressId ||
        (this.config.latitude !== undefined && this.config.longitude !== undefined)
    );
  }

  private async callReadOnlyTool(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    // Hard boundary: prohibit cart, payment, and order placement tools
    if (!ALLOWED_MCP_READ_TOOLS.includes(toolName as AllowedMcpReadTool)) {
      throw new ProviderError(
        'TOOL_DISALLOWED',
        `Tool "${toolName}" is blocked. Campus Pods only permits read-only Swiggy MCP discovery tools.`,
        403
      );
    }

    assertSafeSwiggyEndpoint(this.config.endpoint, this.allowCustomTestHost);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    this.requestCounter += 1;

    try {
      const response = await this.fetchImpl(this.config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${this.config.accessToken}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: this.requestCounter,
          method: 'tools/call',
          params: {
            name: toolName,
            arguments: args,
          },
        }),
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(
          'AUTH_ERROR',
          `Swiggy MCP authentication failed (HTTP ${response.status}). Check SWIGGY_MCP_ACCESS_TOKEN.`,
          response.status
        );
      }

      if (!response.ok) {
        throw new ProviderError(
          'NETWORK_ERROR',
          `Swiggy MCP returned HTTP ${response.status}.`,
          502
        );
      }

      const envelope = await decodeStreamableHttpResponse(response);
      return parseMcpToolPayload(envelope);
    } catch (err: unknown) {
      if (err instanceof ProviderError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ProviderError(
          'TIMEOUT_ERROR',
          `Swiggy MCP request timed out after ${this.config.timeoutMs}ms.`,
          504
        );
      }
      throw new ProviderError(
        'NETWORK_ERROR',
        err instanceof Error ? `Swiggy MCP network error: ${err.message}` : 'Swiggy MCP network error.',
        502
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async getStatus(): Promise<CatalogStatusInfo> {
    const locationConfigured = this.hasLocation();
    return {
      source: 'mcp',
      providerName: this.name,
      configured: Boolean(this.config.accessToken),
      connected: Boolean(this.config.accessToken && locationConfigured),
      endpoint: this.config.endpoint,
      transport: 'streamable-http-jsonrpc',
      authMethod: 'oauth2.1-pkce-bearer',
      locationConfigured,
      allowedTools: ALLOWED_MCP_READ_TOOLS,
      message: locationConfigured
        ? 'Swiggy Food MCP Bearer token and location are configured (read-only discovery mode).'
        : 'SWIGGY_MCP_ACCESS_TOKEN is set, but delivery location (SWIGGY_MCP_ADDRESS_ID or latitude/longitude) is missing.',
      lastCheckedAt: new Date().toISOString(),
    };
  }

  async searchRestaurants(query: RestaurantQuery): Promise<ProviderResult<Restaurant[]>> {
    const locationArgs = buildLocationArgs(this.config);
    const searchTerm =
      query.query?.trim() ||
      (query.cuisine && query.cuisine !== 'All' ? query.cuisine : undefined);

    const args: Record<string, unknown> = {
      ...locationArgs,
      ...(searchTerm ? { query: searchTerm } : {}),
    };

    const payload = await this.callReadOnlyTool('search_restaurants', args);
    const { openRestaurants, filteredClosedCount, hasMore, page, nextOffset } =
      normalizeMcpRestaurantsPayload(payload);

    const filtered = query.vegOnly
      ? openRestaurants.filter((r) => r.isPureVeg)
      : openRestaurants;

    return {
      source: 'mcp',
      data: filtered,
      pagination: {
        hasMore,
        page,
        nextOffset,
        total: filtered.length,
        filteredClosedCount,
      },
    };
  }

  async getRestaurantMenu(
    query: MenuQuery
  ): Promise<ProviderResult<{ restaurant: Restaurant; items: MenuItem[] }>> {
    const locationArgs = buildLocationArgs(this.config);
    const args: Record<string, unknown> = {
      ...locationArgs,
      restaurantId: query.restaurantId,
    };

    const payload = await this.callReadOnlyTool('get_restaurant_menu', args);
    const { items, hasMore, page, nextOffset } = normalizeMcpMenuPayload(payload);

    const q = query.query?.trim().toLowerCase() ?? '';
    const filteredItems = items.filter((item) => {
      if (query.vegOnly && !item.isVeg) return false;
      if (q && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const restaurant: Restaurant = {
      id: query.restaurantId,
      externalId: query.restaurantId,
      source: 'mcp',
      availabilityStatus: 'OPEN',
      name: typeof payload.restaurantName === 'string' ? payload.restaurantName : 'Swiggy Restaurant',
      cuisine: 'Cafe & Chai',
      tagline: 'Live Swiggy menu (read-only)',
      rating: 0,
      ratingKnown: false,
      reviewCount: 0,
      etaMinutes: 'ETA unavailable',
      distanceKm: 0,
      minOrder: 0,
      deliveryFee: 0,
      deliveryFeeKnown: false,
      freeDeliveryThreshold: 0,
      discountThreshold: 0,
      discountAmount: 0,
      packagingPerMember: 10,
      isPureVeg: filteredItems.length > 0 && filteredItems.every((i) => i.isVeg),
      areaLabel: 'Swiggy Live Area',
      menu: filteredItems,
    };

    return {
      source: 'mcp',
      data: { restaurant, items: filteredItems },
      pagination: {
        hasMore,
        page,
        nextOffset,
        total: filteredItems.length,
      },
    };
  }

  async searchMenu(query: SearchMenuQuery): Promise<ProviderResult<MenuItem[]>> {
    const locationArgs = buildLocationArgs(this.config);
    const args: Record<string, unknown> = {
      ...locationArgs,
      query: query.query,
      ...(query.vegOnly ? { vegFilter: 1 } : {}),
      ...(query.restaurantId ? { restaurantIdOfAddedItem: query.restaurantId } : {}),
      ...(query.nextOffset ? { nextOffset: query.nextOffset } : {}),
    };

    const payload = await this.callReadOnlyTool('search_menu', args);
    const { items, hasMore, page, nextOffset } = normalizeMcpMenuPayload(payload);

    return {
      source: 'mcp',
      data: items,
      pagination: {
        hasMore,
        page,
        nextOffset,
        total: items.length,
      },
    };
  }
}
