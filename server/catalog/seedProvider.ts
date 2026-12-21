import { SEED_RESTAURANTS } from '../../src/data/seedData';
import type { CatalogStatusInfo, MenuItem, Restaurant } from '../../src/types';
import {
  ALLOWED_MCP_READ_TOOLS,
  MenuQuery,
  OFFICIAL_SWIGGY_FOOD_MCP_URL,
  ProviderError,
  ProviderResult,
  RestaurantProvider,
  RestaurantQuery,
  SearchMenuQuery,
} from './types';

function cloneRestaurant(r: Restaurant): Restaurant {
  return {
    ...r,
    externalId: r.externalId ?? r.id,
    source: 'demo_fallback',
    availabilityStatus: 'OPEN',
    ratingKnown: true,
    deliveryFeeKnown: true,
    menu: r.menu.map((item) => ({
      ...item,
      externalId: item.externalId ?? item.id,
      inStock: true,
      priceKnown: true,
      vegKnown: true,
    })),
  };
}

export class SeedRestaurantProvider implements RestaurantProvider {
  readonly name = 'Adamas Demo Seed Catalogue';
  readonly source = 'demo_fallback' as const;

  async getStatus(): Promise<CatalogStatusInfo> {
    return {
      source: 'demo_fallback',
      providerName: this.name,
      configured: false,
      connected: false,
      endpoint: OFFICIAL_SWIGGY_FOOD_MCP_URL,
      transport: 'streamable-http-jsonrpc',
      authMethod: 'oauth2.1-pkce-bearer',
      locationConfigured: false,
      allowedTools: ALLOWED_MCP_READ_TOOLS,
      message: 'Running on local fictional demo catalogue. Swiggy Food MCP credentials are not configured.',
      lastCheckedAt: new Date().toISOString(),
    };
  }

  async searchRestaurants(query: RestaurantQuery): Promise<ProviderResult<Restaurant[]>> {
    const q = query.query?.trim().toLowerCase() ?? '';
    const list = SEED_RESTAURANTS.map(cloneRestaurant).filter((r) => {
      if (query.cuisine && query.cuisine !== 'All' && r.cuisine !== query.cuisine) {
        return false;
      }
      if (query.vegOnly && !r.isPureVeg) {
        return false;
      }
      if (q) {
        const hay = `${r.name} ${r.cuisine} ${r.tagline} ${r.areaLabel} ${r.menu.map((m) => m.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return {
      source: 'demo_fallback',
      data: list,
      pagination: {
        page: 1,
        hasMore: false,
        total: list.length,
        filteredClosedCount: 0,
      },
    };
  }

  async getRestaurantMenu(
    query: MenuQuery
  ): Promise<ProviderResult<{ restaurant: Restaurant; items: MenuItem[] }>> {
    const found = SEED_RESTAURANTS.find((r) => r.id === query.restaurantId);
    if (!found) {
      throw new ProviderError('NOT_FOUND', `Restaurant "${query.restaurantId}" not found in demo catalogue.`, 404);
    }

    const restaurant = cloneRestaurant(found);
    const q = query.query?.trim().toLowerCase() ?? '';
    const items = restaurant.menu.filter((item) => {
      if (query.vegOnly && !item.isVeg) return false;
      if (q && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return {
      source: 'demo_fallback',
      data: { restaurant, items },
      pagination: {
        page: 1,
        hasMore: false,
        total: items.length,
      },
    };
  }

  async searchMenu(query: SearchMenuQuery): Promise<ProviderResult<MenuItem[]>> {
    const q = query.query.trim().toLowerCase();
    const restaurants = query.restaurantId
      ? SEED_RESTAURANTS.filter((r) => r.id === query.restaurantId)
      : SEED_RESTAURANTS;

    const items: MenuItem[] = [];
    for (const r of restaurants) {
      for (const item of cloneRestaurant(r).menu) {
        if (query.vegOnly && !item.isVeg) continue;
        if (q && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)) {
          continue;
        }
        items.push(item);
      }
    }

    return {
      source: 'demo_fallback',
      data: items,
      pagination: {
        page: 1,
        hasMore: false,
        total: items.length,
      },
    };
  }
}
