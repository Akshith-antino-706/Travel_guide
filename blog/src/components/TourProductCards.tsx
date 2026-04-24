import { useEffect, useRef, useState } from 'react';
import type { Product, CityProductConfig } from '../utils/city-products';
import { buildProductsUrl } from '../utils/city-products';

interface Props {
  /** Config for tour + activities tabs (cities with tour/activities API coverage) */
  tourConfig?: CityProductConfig;
  /** Config for holiday packages tab */
  holidayConfig?: CityProductConfig;
  /** Config for cruise packages tab */
  cruiseConfig?: CityProductConfig;
  /** Config for yacht rentals tab */
  yachtConfig?: CityProductConfig;
  /** Items shown per page (also the fetch size per pagination click) */
  pageSize?: number;
  heading?: string;
}

type Tab = 'activities' | 'holidays' | 'cruises' | 'yachts';

const TAB_LABELS: Record<Tab, string> = {
  activities: 'Activities',
  holidays:   'Holidays',
  cruises:    'Cruises',
  yachts:     'Yachts',
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function PriceTag({ normal, sale, currency }: { normal: number; sale: number; currency: string }) {
  if (sale === 0 && normal === 0) {
    return (
      <span className="text-sm font-semibold text-gray-600 italic">Get Quote</span>
    );
  }
  const hasDiscount = sale < normal;
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-base font-bold text-gray-900">
        {currency} {sale.toLocaleString()}
      </span>
      {hasDiscount && (
        <span className="text-xs text-gray-400 line-through">
          {currency} {normal.toLocaleString()}
        </span>
      )}
    </div>
  );
}

function ProductCard({ product }: { product: Product }) {
  const hasDiscount = product.salePrice < product.normalPrice;
  const discountPct = hasDiscount
    ? Math.round(((product.normalPrice - product.salePrice) / product.normalPrice) * 100)
    : 0;

  return (
    <a
      href={product.url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="group flex flex-col bg-white rounded-xl border border-gray-100 overflow-hidden
                 hover:border-gray-300 hover:shadow-md transition-all duration-200"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
        {hasDiscount && (
          <span className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            {discountPct}% OFF
          </span>
        )}
      </div>

      <div className="p-3 flex flex-col flex-1">
        <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-medium">
          {product.item_group_id.replace(/-/g, ' ')}
        </p>
        <h4 className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2 mb-2 flex-1">
          {product.name}
        </h4>
        <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-50">
          <PriceTag normal={product.normalPrice} sale={product.salePrice} currency={product.currency} />
          <span className="text-xs text-gray-900 font-medium group-hover:underline">Book →</span>
        </div>
      </div>
    </a>
  );
}

function SkeletonCard() {
  return (
    <div className="flex flex-col bg-white rounded-xl border border-gray-100 overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-gray-100" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-gray-100 rounded w-1/2" />
        <div className="h-4 bg-gray-100 rounded w-full" />
        <div className="h-4 bg-gray-100 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/3 mt-3" />
      </div>
    </div>
  );
}

// ─── Data hook ────────────────────────────────────────────────────────────────

const sortByDiscount = (a: Product, b: Product) => {
  const aD = a.salePrice < a.normalPrice ? 1 : 0;
  const bD = b.salePrice < b.normalPrice ? 1 : 0;
  return bD - aD;
};

function useTabProducts(
  config: CityProductConfig,
  apiType: 'tour' | 'activities' | 'holiday' | 'cruise' | 'yacht',
  page: number,
  pageSize: number,
) {
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  // Cache already-fetched pages per (cityId, apiType) so going back doesn't refetch
  const cacheRef = useRef<Map<string, Product[]>>(new Map());
  const totalRef = useRef<number>(0);

  useEffect(() => {
    const cacheKey = `${config.cityId}:${apiType}:${page}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setProducts(cached);
      setTotal(totalRef.current);
      setLoading(false);
      setEmpty(cached.length === 0 && page === 0);
      return;
    }

    setLoading(true);
    const offset = page * pageSize;
    fetch(buildProductsUrl(config, apiType, pageSize, offset))
      .then((r) => r.json())
      .then((data) => {
        const raw: Product[] = data.products ?? [];
        const count: number = data.count ?? raw.length;
        // If the API ignored pagination params and returned the full list, slice client-side.
        const items = raw.length > pageSize
          ? raw.slice().sort(sortByDiscount).slice(offset, offset + pageSize)
          : raw.slice().sort(sortByDiscount);
        cacheRef.current.set(cacheKey, items);
        totalRef.current = count;
        setProducts(items);
        setTotal(count);
        if (page === 0) setEmpty(count === 0);
      })
      .catch(() => { if (page === 0) setEmpty(true); })
      .finally(() => setLoading(false));
  }, [config.cityId, apiType, page, pageSize]);

  // Clear cache when city or api type changes
  useEffect(() => {
    cacheRef.current = new Map();
    totalRef.current = 0;
  }, [config.cityId, apiType]);

  return { products, total, loading, empty };
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function TourProductCards({
  tourConfig,
  holidayConfig,
  cruiseConfig,
  yachtConfig,
  pageSize = 6,
  heading,
}: Props) {
  // Build ordered tab list based on which configs are provided
  const tabs: Tab[] = [];
  if (tourConfig)    tabs.push('activities');
  if (holidayConfig) tabs.push('holidays');
  if (cruiseConfig)  tabs.push('cruises');
  if (yachtConfig)   tabs.push('yachts');

  const [activeTab, setActiveTab] = useState<Tab>(tabs[0] ?? 'activities');
  // Each tab remembers its own page cursor so switching tabs doesn't reset the other
  const [pageByTab, setPageByTab] = useState<Record<Tab, number>>({
    activities: 0, holidays: 0, cruises: 0, yachts: 0,
  });

  // Derive the cityName for the "View all" link from whichever config is available
  const primaryConfig = tourConfig ?? holidayConfig ?? cruiseConfig ?? yachtConfig;

  // Each tab fetches one page at a time (pageSize items). Clicking pagination triggers the next fetch.
  const activitiesData = useTabProducts(
    tourConfig ?? { cityId: 0, cityName: '', countryName: '' },
    'activities',
    pageByTab.activities,
    pageSize,
  );
  const holidaysData = useTabProducts(
    holidayConfig ?? { cityId: 0, cityName: '', countryName: '' },
    'holiday',
    pageByTab.holidays,
    pageSize,
  );
  const cruisesData = useTabProducts(
    cruiseConfig ?? { cityId: 0, cityName: '', countryName: '' },
    'cruise',
    pageByTab.cruises,
    pageSize,
  );
  const yachtsData = useTabProducts(
    yachtConfig ?? { cityId: 0, cityName: '', countryName: '' },
    'yacht',
    pageByTab.yachts,
    pageSize,
  );

  if (tabs.length === 0 || !primaryConfig) return null;

  // Map each tab to its fetched data
  const dataMap: Record<Tab, ReturnType<typeof useTabProducts>> = {
    activities: activitiesData,
    holidays:   holidaysData,
    cruises:    cruisesData,
    yachts:     yachtsData,
  };

  // Filter out tabs where the API returned no results (after loading)
  const availableTabs = tabs.filter((t) => {
    const d = dataMap[t];
    return !(!d.loading && d.empty);
  });

  if (availableTabs.length === 0) return null;

  // Keep activeTab valid
  const currentTab = availableTabs.includes(activeTab) ? activeTab : availableTabs[0];
  const current = dataMap[currentTab];

  const totalPages = Math.max(1, Math.ceil(current.total / pageSize));
  const page = Math.min(pageByTab[currentTab], Math.max(0, totalPages - 1));
  const visibleProducts = current.products;

  const goTo = (next: number) => {
    setPageByTab((prev) => ({ ...prev, [currentTab]: Math.max(0, Math.min(totalPages - 1, next)) }));
  };

  const title = heading ?? `Things to Do in ${primaryConfig.cityName.replace(' City', '')}`;

  return (
    <section className="py-8 border-t border-gray-100">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        </div>
        <a
          href="https://www.raynatours.com/"
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="text-xs text-gray-500 hover:text-gray-900 transition-colors shrink-0 mt-1"
        >
          View all →
        </a>
      </div>

      {/* Tabs — only show if more than one available */}
      {availableTabs.length > 1 && (
        <div className="flex gap-2 mb-5 flex-wrap">
          {availableTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                currentTab === tab
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {current.loading
          ? Array.from({ length: pageSize }).map((_, i) => <SkeletonCard key={i} />)
          : visibleProducts.map((p) => <ProductCard key={p.url} product={p} />)}
      </div>

      {/* Pagination controls — only when more than one page */}
      {!current.loading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={() => goTo(page - 1)}
            disabled={page === 0}
            aria-label="Previous page"
            className="w-9 h-9 rounded-full border border-gray-200 bg-white flex items-center justify-center text-gray-700
                       hover:bg-gray-50 hover:border-gray-300 transition-colors
                       disabled:opacity-40 disabled:pointer-events-none"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-sm font-medium text-gray-600 tabular-nums min-w-[60px] text-center">
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => goTo(page + 1)}
            disabled={page >= totalPages - 1}
            aria-label="Next page"
            className="w-9 h-9 rounded-full border border-gray-200 bg-white flex items-center justify-center text-gray-700
                       hover:bg-gray-50 hover:border-gray-300 transition-colors
                       disabled:opacity-40 disabled:pointer-events-none"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
