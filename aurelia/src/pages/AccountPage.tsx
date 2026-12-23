import {Heart, Package, User} from 'lucide-react';
import {Link} from 'react-router-dom';
import {Reveal} from '../components/Reveal';
import {useStore} from '../context/StoreContext';

export function AccountPage() {
  const {wishlist} = useStore();

  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">Your account</p>
          <h1 className="page-title">Welcome</h1>
          <p className="page-lede">
            This is a demonstration storefront — accounts, orders and payments are not
            connected. Your bag and wishlist are saved on this device.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container account">
          <Reveal className="account__card">
            <User size={20} strokeWidth={1.2} />
            <h2>Sign in</h2>
            <p>Account access arrives with the full store launch.</p>
            <form className="form" onSubmit={(event) => event.preventDefault()}>
              <label>
                <span>Email</span>
                <input type="email" placeholder="you@example.com" />
              </label>
              <label>
                <span>Password</span>
                <input type="password" placeholder="••••••••" />
              </label>
              <button type="submit" className="btn btn--outline" disabled>
                Sign in — coming soon
              </button>
            </form>
          </Reveal>

          <div className="account__side">
            <Reveal delay={80}>
              <Link to="/wishlist" className="account__tile">
                <Heart size={18} strokeWidth={1.2} />
                <span>Wishlist</span>
                <strong>{wishlist.length}</strong>
              </Link>
            </Reveal>
            <Reveal delay={140}>
              <Link to="/shop" className="account__tile">
                <Package size={18} strokeWidth={1.2} />
                <span>Continue shopping</span>
                <strong>12</strong>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
