import {Minus, Plus, ShoppingBag, Trash2} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useStore} from '../context/StoreContext';
import {products} from '../data/products';
import {money} from '../lib/format';
import {CloseButton} from './CloseButton';

const GIFT_WRAP_THRESHOLD = 600;

export function CartDrawer() {
  const {cart, cartOpen, setCartOpen, removeFromCart, setQty, subtotal, cartCount} = useStore();

  const lines = cart
    .map((line) => ({line, product: products.find((p) => p.id === line.id)}))
    .filter((entry): entry is {line: typeof entry.line; product: NonNullable<typeof entry.product>} =>
      Boolean(entry.product),
    );

  const remaining = Math.max(0, GIFT_WRAP_THRESHOLD - subtotal);
  const progress = Math.min(100, Math.round((subtotal / GIFT_WRAP_THRESHOLD) * 100));

  return (
    <div className={`drawer drawer--right${cartOpen ? ' is-open' : ''}`} aria-hidden={!cartOpen}>
      <button
        type="button"
        className="drawer__scrim"
        onClick={() => setCartOpen(false)}
        tabIndex={cartOpen ? 0 : -1}
        aria-label="Close bag"
      />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <header className="cart-drawer__head">
          <div>
            <p className="eyebrow">Your bag</p>
            <h2>
              {cartCount} {cartCount === 1 ? 'piece' : 'pieces'}
            </h2>
          </div>
          <CloseButton onClick={() => setCartOpen(false)} label="Close bag" />
        </header>

        {lines.length === 0 ? (
          <div className="cart-drawer__empty">
            <ShoppingBag size={28} strokeWidth={1} />
            <p>Your bag is waiting for something beautiful.</p>
            <Link to="/shop" className="btn btn--gold" onClick={() => setCartOpen(false)}>
              Discover the collection
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-drawer__progress">
              <p>
                {remaining > 0
                  ? `${money(remaining)} away from complimentary signature gift packaging.`
                  : 'Complimentary signature gift packaging included.'}
              </p>
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <span style={{width: `${progress}%`}} />
              </div>
            </div>

            <ul className="cart-lines">
              {lines.map(({line, product}) => (
                <li key={product.id} className="cart-line">
                  <Link to={`/product/${product.slug}`} onClick={() => setCartOpen(false)}>
                    <img src={product.image} alt={product.name} />
                  </Link>
                  <div className="cart-line__info">
                    <Link to={`/product/${product.slug}`} onClick={() => setCartOpen(false)}>
                      {product.name}
                    </Link>
                    <span className="cart-line__meta">{product.material}</span>
                    <div className="cart-line__row">
                      <div className="qty">
                        <button
                          type="button"
                          onClick={() => setQty(product.id, line.qty - 1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                        >
                          <Minus size={12} strokeWidth={1.6} />
                        </button>
                        <span aria-live="polite">{line.qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(product.id, line.qty + 1)}
                          aria-label={`Increase quantity of ${product.name}`}
                        >
                          <Plus size={12} strokeWidth={1.6} />
                        </button>
                      </div>
                      <span className="cart-line__price">{money(product.price * line.qty)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cart-line__remove"
                    onClick={() => removeFromCart(product.id)}
                    aria-label={`Remove ${product.name} from bag`}
                  >
                    <Trash2 size={14} strokeWidth={1.3} />
                  </button>
                </li>
              ))}
            </ul>

            <footer className="cart-drawer__foot">
              <div className="cart-total">
                <span>Subtotal</span>
                <strong>{money(subtotal)}</strong>
              </div>
              <p className="cart-drawer__note">
                Shipping and taxes calculated at checkout. Free shipping on orders over $150.
              </p>
              <button type="button" className="btn btn--gold btn--full" disabled>
                Checkout — demo store
              </button>
              <Link to="/shop" className="cart-drawer__continue" onClick={() => setCartOpen(false)}>
                Continue shopping
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
