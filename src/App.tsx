import { useEffect, useState } from 'react';
import { HeroSection } from './components/HeroSection';
import { PhaseNotice } from './components/PhaseNotice';
import { SiteHeader, type PreviewNoticePayload } from './components/SiteHeader';
import type { NavItem } from './data/navigation';

/**
 * پوسته اصلی اپلیکیشن NOKAM Coffee Roasters (فاز اول: هدر و هیرو).
 * وضعیت باز بودن منوی موبایل و اعلان‌های پیش‌نمایش فاز اول را هماهنگ می‌کند.
 */
export default function App() {
  // پیام اطلاع‌رسانی موقت هنگام کلیک کاربر روی بخش‌های مربوط به فازهای بعدی
  const [notice, setNotice] = useState<PreviewNoticePayload | null>(null);
  // نگهداری وضعیت کشوی موبایل در ریشه تا بتوانیم <header> و <main> را هنگام باز بودن منو inert کنیم
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // بستن خودکار پیام اعلان پس از ۶ ثانیه برای جلوگیری از شلوغی صفحه
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => {
      setNotice(null);
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [notice]);

  /**
   * مدیریت کلیک روی لینک‌های هدر و منوی موبایل.
   * لینک Home با احترام به تنظیم کاهش حرکت به بالای صفحه اسکرول می‌شود؛
   * سایر لینک‌ها پیام شفاف محدوده فاز اول را نمایش می‌دهند.
   */
  const handleSelectNav = (item: NavItem) => {
    if (item.id === 'home') {
      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
      setNotice(null);
      return;
    }

    setNotice({
      title: `${item.label} — Phase 01 Scope`,
      message: `The ${item.label} route is planned for a later phase. Phase 01 implements only the header and hero section.`,
    });
  };

  return (
    <>
      <SiteHeader
        // در فاز اول همیشه Home فعال می‌ماند تا مقدار aria-current="page" واقعی باشد
        activeNavId="home"
        isMobileMenuOpen={isMobileMenuOpen}
        onMobileMenuOpenChange={setIsMobileMenuOpen}
        onSelectNav={handleSelectNav}
        onTriggerPreviewNotice={setNotice}
      />
      {/* غیرفعال‌سازی موقت بخش اصلی هنگام باز بودن منوی موبایل برای حبس فوکوس داخل دیالوگ */}
      <main id="main-content" inert={isMobileMenuOpen || undefined}>
        <HeroSection onTriggerPreviewNotice={setNotice} />
      </main>
      <PhaseNotice notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}
