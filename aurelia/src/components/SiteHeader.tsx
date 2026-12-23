import {Heart, Menu, Search, ShoppingBag, User} from 'lucide-react';
import {useEffect, useState} from 'react';
import {Link, NavLink, useLocation} from 'react-router-dom';
import {useStore} from '../context/StoreContext';
import {navLinks} from '../data/navigation';
import {MobileNav} from './MobileNav';

export function SiteHeader() {
  const {cartCount, setCartOpen, setSearchOpen} = useStore();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      setScrolled(y > 16);
      if (Math.abs(delta) > 4) {
        setHidden(y > 160 && delta > 0);
        lastY = y;
      }
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}${hidden ? ' is-hidden' : ''}`}>
      <div className="site-header__inner">
        <button
          type="button"
          className="icon-btn site-header__burger"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          aria-expanded={mobileOpen}
        >
          <Menu size={20} strokeWidth={1.4} />
        </button>

        <Link to="/" className="wordmark" aria-label="AURELIA home">
          AURELIA
        </Link>

        <nav className="site-nav" aria-label="Primary">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({isActive}) => `site-nav__link${isActive ? ' is-active' : ''}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="site-header__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSearchOpen(true)}
            aria-label="Search jewelry"
          >
            <Search size={18} strokeWidth={1.4} />
          </button>
          <Link to="/account" className="icon-btn" aria-label="Your account">
            <User size={18} strokeWidth={1.4} />
          </Link>
          <Link to="/wishlist" className="icon-btn icon-btn--count" aria-label="Wishlist">
            <Heart size={18} strokeWidth={1.4} />
            <WishlistCount />
          </Link>
          <button
            type="button"
            className="icon-btn icon-btn--count"
            onClick={() => setCartOpen(true)}
            aria-label={`Shopping bag, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
          >
            <ShoppingBag size={18} strokeWidth={1.4} />
            {cartCount > 0 && <span className="count-bubble">{cartCount}</span>}
          </button>
        </div>
      </div>

      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </header>
  );
}

function WishlistCount() {
  const {wishlist} = useStore();
  if (wishlist.length === 0) return null;
  return <span className="count-bubble count-bubble--quiet">{wishlist.length}</span>;
}
