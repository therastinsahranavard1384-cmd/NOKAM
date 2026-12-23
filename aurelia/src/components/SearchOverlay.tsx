import {Search} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {useStore} from '../context/StoreContext';
import {products} from '../data/products';
import {categoryLabel} from '../data/categories';
import {money} from '../lib/format';
import {CloseButton} from './CloseButton';

const suggestions = ['Gold hoops', 'Pearl necklace', 'Engagement', 'Gifts under $600'];

export function SearchOverlay() {
  const {searchOpen, setSearchOpen} = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
  }, [searchOpen]);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return products
      .filter((product) =>
        [product.name, product.category, product.material, product.stone, ...product.tags]
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
      .slice(0, 5);
  }, [query]);

  const submit = (term: string) => {
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(term.trim())}`);
  };

  if (!searchOpen) return null;

  return (
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Search">
      <div className="search-overlay__bar">
        <form
          className="search-overlay__form"
          onSubmit={(event) => {
            event.preventDefault();
            submit(query);
          }}
        >
          <Search size={20} strokeWidth={1.3} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search rings, necklaces, pearls…"
            aria-label="Search products"
          />
        </form>
        <CloseButton onClick={() => setSearchOpen(false)} label="Close search" />
      </div>

      <div className="search-overlay__body">
        {query.trim() === '' ? (
          <div className="search-overlay__suggest">
            <p className="eyebrow">Popular searches</p>
            <div className="search-overlay__chips">
              {suggestions.map((item) => (
                <button key={item} type="button" className="chip" onClick={() => submit(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : results.length === 0 ? (
          <p className="search-overlay__empty">
            No pieces match “{query}”. Try “gold”, “pearl” or browse the full collection.
          </p>
        ) : (
          <ul className="search-results">
            {results.map((product) => (
              <li key={product.id}>
                <Link to={`/product/${product.slug}`} onClick={() => setSearchOpen(false)}>
                  <img src={product.image} alt="" aria-hidden="true" />
                  <span>
                    <strong>{product.name}</strong>
                    <em>{categoryLabel(product.category)}</em>
                  </span>
                  <span className="search-results__price">{money(product.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
