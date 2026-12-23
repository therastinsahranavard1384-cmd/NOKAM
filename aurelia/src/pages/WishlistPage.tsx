import {Heart} from 'lucide-react';
import {Link} from 'react-router-dom';
import {ProductCard} from '../components/ProductCard';
import {Reveal} from '../components/Reveal';
import {useStore} from '../context/StoreContext';
import {products} from '../data/products';

export function WishlistPage() {
  const {wishlist} = useStore();
  const saved = products.filter((product) => wishlist.includes(product.id));

  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">Saved for later</p>
          <h1 className="page-title">Your Wishlist</h1>
          <p className="page-lede">
            {saved.length === 0
              ? 'Nothing saved yet — tap the heart on any piece to keep it here.'
              : `${saved.length} ${saved.length === 1 ? 'piece' : 'pieces'} kept in your wishlist.`}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {saved.length === 0 ? (
            <div className="empty-state">
              <Heart size={26} strokeWidth={1} />
              <h2>Your wishlist is empty</h2>
              <p>Browse the collection and save the pieces you would like to come back to.</p>
              <Link to="/shop" className="btn btn--gold">
                Discover jewelry
              </Link>
            </div>
          ) : (
            <div className="product-grid">
              {saved.map((product, index) => (
                <Reveal key={product.id} delay={index * 50}>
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
