import {SlidersHorizontal} from 'lucide-react';
import {useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ProductCard} from '../components/ProductCard';
import {Reveal} from '../components/Reveal';
import {categories} from '../data/categories';
import type {CategoryId} from '../data/products';
import {inCategory, products} from '../data/products';

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'name';

const sorts: {value: SortKey; label: string}[] = [
  {value: 'featured', label: 'Featured'},
  {value: 'price-asc', label: 'Price: low to high'},
  {value: 'price-desc', label: 'Price: high to low'},
  {value: 'name', label: 'Alphabetical'},
];

const isCategoryId = (value: string | null): value is CategoryId =>
  Boolean(value) && categories.some((category) => category.id === value);

export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const [sort, setSort] = useState<SortKey>('featured');

  const activeCategory = isCategoryId(params.get('category')) ? (params.get('category') as CategoryId) : null;
  const query = params.get('q') ?? '';

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, {replace: true});
  };

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesCategory = activeCategory ? inCategory(product, activeCategory) : true;
      const matchesQuery = term
        ? [product.name, product.category, product.material, product.stone, ...product.tags]
            .join(' ')
            .toLowerCase()
            .includes(term)
        : true;
      return matchesCategory && matchesQuery;
    });

    switch (sort) {
      case 'price-asc':
        return [...filtered].sort((a, b) => a.price - b.price);
      case 'price-desc':
        return [...filtered].sort((a, b) => b.price - a.price);
      case 'name':
        return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
      default:
        return filtered;
    }
  }, [activeCategory, query, sort]);

  const heading = activeCategory
    ? categories.find((category) => category.id === activeCategory)?.label ?? 'All Jewelry'
    : 'All Jewelry';

  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">The collection</p>
          <h1 className="page-title">{query ? `Results for “${query}”` : heading}</h1>
          <p className="page-lede">
            {visible.length} {visible.length === 1 ? 'piece' : 'pieces'} — each one made by
            hand in our Florentine atelier.
          </p>
        </div>
      </section>

      <section className="section shop">
        <div className="container">
          <div className="shop__toolbar">
            <div className="shop__filters" role="group" aria-label="Filter by category">
              <button
                type="button"
                className={`chip${!activeCategory ? ' is-active' : ''}`}
                onClick={() => setParam('category', null)}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={`chip${activeCategory === category.id ? ' is-active' : ''}`}
                  onClick={() => setParam('category', category.id)}
                >
                  {category.label}
                </button>
              ))}
            </div>

            <div className="shop__controls">
              {query && (
                <button type="button" className="text-link" onClick={() => setParam('q', null)}>
                  Clear “{query}”
                </button>
              )}
              <label className="shop__sort">
                <SlidersHorizontal size={14} strokeWidth={1.4} aria-hidden="true" />
                <span className="sr-only">Sort products</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
                  {sorts.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="empty-state">
              <h2>Nothing here just yet</h2>
              <p>
                We could not find a piece matching that filter. Try another category or
                browse the full collection.
              </p>
              <Link to="/shop" className="btn btn--gold">
                View all jewelry
              </Link>
            </div>
          ) : (
            <div className="product-grid">
              {visible.map((product, index) => (
                <Reveal key={product.id} delay={Math.min(index, 6) * 50}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
