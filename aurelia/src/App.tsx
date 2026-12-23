import {useEffect} from 'react';
import {Route, Routes, useLocation} from 'react-router-dom';
import {useStore} from './context/StoreContext';
import {AnnouncementBar} from './components/AnnouncementBar';
import {CartDrawer} from './components/CartDrawer';
import {SearchOverlay} from './components/SearchOverlay';
import {SiteFooter} from './components/SiteFooter';
import {SiteHeader} from './components/SiteHeader';
import {Toast} from './components/Toast';
import {AboutPage} from './pages/AboutPage';
import {AccountPage} from './pages/AccountPage';
import {BlogPage} from './pages/BlogPage';
import {BlogPostPage} from './pages/BlogPostPage';
import {CollectionsPage} from './pages/CollectionsPage';
import {ContactPage} from './pages/ContactPage';
import {HomePage} from './pages/HomePage';
import {NotFoundPage} from './pages/NotFoundPage';
import {ProductPage} from './pages/ProductPage';
import {ShopPage} from './pages/ShopPage';
import {WishlistPage} from './pages/WishlistPage';

function ScrollToTop() {
  const {pathname, hash} = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({behavior: 'smooth', block: 'start'});
        return;
      }
    }
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  }, [pathname, hash]);

  return null;
}

export default function App() {
  const {pathname} = useLocation();
  const {setCartOpen, setSearchOpen} = useStore();

  // Overlays belong to the page they were opened on.
  useEffect(() => {
    setCartOpen(false);
    setSearchOpen(false);
  }, [pathname, setCartOpen, setSearchOpen]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AnnouncementBar />
      <SiteHeader />
      <main id="main" key={pathname} className="page">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <SiteFooter />
      <CartDrawer />
      <SearchOverlay />
      <Toast />
      <ScrollToTop />
    </>
  );
}
