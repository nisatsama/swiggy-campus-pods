import type {
  CatalogPagination,
  CatalogSource,
  CatalogStatusInfo,
  CuisineType,
  MenuItem,
  Restaurant,
} from '../../src/types';

export const ALLOWED_MCP_READ_TOOLS = [
  'search_restaurants',
  'get_restaurant_menu',
  'search_menu',
] as const;

export type AllowedMcpReadTool = (typeof ALLOWED_MCP_READ_TOOLS)[number];

export const OFFICIAL_SWIGGY_FOOD_MCP_URL = 'https://mcp.swiggy.com/food';

export interface RestaurantQuery {
  query?: string;
  cuisine?: CuisineType | 'All';
  vegOnly?: boolean;
  page?: number;
  nextOffset?: string;
}

export interface MenuQuery {
  restaurantId: string;
  query?: string;
  vegOnly?: boolean;
  nextOffset?: string;
}

export interface SearchMenuQuery {
  query: string;
  restaurantId?: string;
  vegOnly?: boolean;
  nextOffset?: string;
}

export type ProviderErrorCode =
  | 'NOT_CONFIGURED'
  | 'AUTH_ERROR'
  | 'TIMEOUT_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | 'TOOL_DISALLOWED'
  | 'NOT_FOUND';

export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly statusCode: number;

  constructor(code: ProviderErrorCode, message: string, statusCode = 502) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ProviderResult<T> {
  source: CatalogSource;
  data: T;
  pagination?: CatalogPagination;
  error?: string;
}

export interface RestaurantProvider {
  readonly name: string;
  readonly source: CatalogSource;
  getStatus(): Promise<CatalogStatusInfo>;
  searchRestaurants(query: RestaurantQuery): Promise<ProviderResult<Restaurant[]>>;
  getRestaurantMenu(query: MenuQuery): Promise<ProviderResult<{ restaurant: Restaurant; items: MenuItem[] }>>;
  searchMenu(query: SearchMenuQuery): Promise<ProviderResult<MenuItem[]>>;
}
