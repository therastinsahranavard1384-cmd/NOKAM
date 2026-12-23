import {ArrowRight, Heart, ShoppingBag, User} from 'lucide-react';
import {Link} from 'react-router-dom';
import {navLinks} from '../data/navigation';
import {categories} from '../data/categories';
import {CloseButton} from './CloseButton';

type MobileNavProps = {
  open: boolean;
  onClose: () => void;
};

export function MobileNav({open, onClose}: MobileNavProps) {
  return (
    <div className={`drawer drawer--left${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <button
        type="button"
        className="drawer__scrim"
        onClick={onClose}
        tabIndex={open ? 0 : -1}
        aria-label="Close menu"
      />
      <div className="mobile-nav" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="mobile-nav__head">
          <span className="wordmark wordmark--sm">AURELIA</span>
          <CloseButton onClick={onClose} label="Close menu" />
        </div>

        <nav className="mobile-nav__primary" aria-label="Mobile">
          {navLinks.map((link) => (
            <Link key={link.to} to={link.to} onClick={onClose}>
              {link.label}
              <ArrowRight size={16} strokeWidth={1.2} />
            </Link>
          ))}
        </nav>

        <div className="mobile-nav__section">
          <p className="eyebrow">Shop by category</p>
          <div className="mobile-nav__categories">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/shop?category=${category.id}`}
                onClick={onClose}
                className="chip"
              >
                {category.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mobile-nav__footer">
          <Link to="/wishlist" onClick={onClose}>
            <Heart size={16} strokeWidth={1.3} /> Wishlist
          </Link>
          <Link to="/account" onClick={onClose}>
            <User size={16} strokeWidth={1.3} /> Account
          </Link>
          <Link to="/shop" onClick={onClose}>
            <ShoppingBag size={16} strokeWidth={1.3} /> Shop all
          </Link>
        </div>
      </div>
    </div>
  );
}
