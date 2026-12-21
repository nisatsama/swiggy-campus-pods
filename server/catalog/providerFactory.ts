import { SEED_RESTAURANTS } from '../../src/data/seedData';
import type { CatalogStatusInfo, MenuItem, Restaurant } from '../../src/types';
import { SeedRestaurantProvider } from './seedProvider';
import { SwiggyMcpAdapter, readSwiggyMcpConfigFromEnv } from './swiggyMcpAdapter';
import {
  MenuQuery,
  ProviderError,
  ProviderResult,
  RestaurantProvider,
  RestaurantQuery,
} from './types';

const SEED_IDS = new Set(SEED_RESTAURANTS.map((r) => r.id));

export interface CatalogService {
  getStatus(): Promise<CatalogStatusInfo>;
  getRestaurants(query: RestaurantQuery): Promise<ProviderResult<Restaurant[]>>;
  getRestaurantMenu(query: MenuQuery): Promise<ProviderResult<{ restaurant: Restaurant; items: MenuItem[] }>>;
}

export function createCatalogService(options?: {
  primary?: RestaurantProvider | null;
  fallback?: RestaurantProvider;
}): CatalogService {
  const fallback = options?.fallback ?? new SeedRestaurantProvider();

  let primary: RestaurantProvider | null =
    options?.primary !== undefined ? options.primary : null;

  if (options?.primary === undefined) {
    const config = readSwiggyMcpConfigFromEnv();
    if (config) {
      primary = new SwiggyMcpAdapter(config);
    }
  }

  return {
    async getStatus(): Promise<CatalogStatusInfo> {
      if (!primary) {
        return fallback.getStatus();
      }
      const status = await primary.getStatus();
      if (!status.connected) {
        const fbStatus = await fallback.getStatus();
        return {
          ...fbStatus,
          configured: status.configured,
          message: status.message,
        };
      }
      return status;
    },

    async getRestaurants(query: RestaurantQuery): Promise<ProviderResult<Restaurant[]>> {
      if (!primary) {
        return fallback.searchRestaurants(query);
      }
      try {
        return await primary.searchRestaurants(query);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Swiggy MCP unavailable; showing demo catalogue.';
        console.warn('[catalog] Falling back to demo catalogue:', message);
        const fb = await fallback.searchRestaurants(query);
        return {
          ...fb,
          error: `${message} Showing demo catalogue instead.`,
        };
      }
    },

    async getRestaurantMenu(
      query: MenuQuery
    ): Promise<ProviderResult<{ restaurant: Restaurant; items: MenuItem[] }>> {
      // Preserve existing seeded Campus Pods restaurant IDs even when MCP is configured
      if (!primary || SEED_IDS.has(query.restaurantId)) {
        return fallback.getRestaurantMenu(query);
      }
      try {
        return await primary.getRestaurantMenu(query);
      } catch (err: unknown) {
        if (err instanceof ProviderError && err.code === 'NOT_FOUND') {
          throw err;
        }
        const message =
          err instanceof Error ? err.message : 'Swiggy MCP menu unavailable.';
        console.warn('[catalog] Menu fallback check for', query.restaurantId, ':', message);
        try {
          const fb = await fallback.getRestaurantMenu(query);
          return {
            ...fb,
            error: `${message} Showing demo menu instead.`,
          };
        } catch {
          throw err instanceof ProviderError
            ? err
            : new ProviderError('NETWORK_ERROR', message, 502);
        }
      }
    },
  };
}
