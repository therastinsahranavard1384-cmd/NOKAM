import { useEffect, useState } from 'react';
import { CoffeeGuideSection } from './components/CoffeeGuideSection';
import { CoffeePhilosophySection } from './components/CoffeePhilosophySection';
import { FeaturedCoffeesSection } from './components/FeaturedCoffeesSection';
import { HeroSection } from './components/HeroSection';
import { PhaseNotice } from './components/PhaseNotice';
import { RoastingProcessSection } from './components/RoastingProcessSection';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader, type PreviewNoticePayload } from './components/SiteHeader';
import type { NavItem } from './data/navigation';

/**
 * پوسته اصلی اپلیکیشن NOKAM Coffee Roasters (هدر، هیرو، قهوه‌های منتخب، فلسفه قهوه، راهنمای دم‌آوری، فرآیند برشته‌کاری و فوتر).
 * وضعیت باز بودن منوی موبایل و اعلان‌های پیش‌نمایش را هماهنگ می‌کند.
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
   * لینک‌های Home، Coffee Guide و Our Story با احترام به تنظیم کاهش حرکت به بخش متناظر اسکرول می‌شوند؛
   * سایر لینک‌ها پیام شفاف محدوده فعلی را نمایش می‌دهند.
   */
  const handleSelectNav = (item: NavItem) => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const scrollBehavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    if (item.id === 'home') {
      window.scrollTo({ top: 0, behavior: scrollBehavior });
      setNotice(null);
      return;
    }

    // نگاشت شناسه لینک‌های منو به بخش‌های موجود در صفحه اصلی
    const sectionMap: Record<string, string> = {
      'coffee-guide': 'coffee-guide',
      'our-story': 'coffee-philosophy',
    };

    const targetId = sectionMap[item.id];
    if (targetId) {
      const targetElement = document.getElementById(targetId);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
        setNotice(null);
        return;
      }
    }

    // برای صفحاتی که هنوز پیاده‌سازی نشده‌اند (مانند Shop، Journal و Contact) اعلان پیش‌نمایش نمایش داده می‌شود
    setNotice({
      title: `${item.label} — Upcoming Page`,
      message: `The ${item.label} route is planned for a later phase. Currently, the homepage showcases the Header, Hero, Featured Coffees, Coffee Philosophy, Coffee Guide, and Roasting Process sections.`,
    });
  };

  return (
    <>
      <SiteHeader
        // در حالت فعلی همیشه Home فعال می‌ماند تا مقدار aria-current="page" واقعی باشد
        activeNavId="home"
        isMobileMenuOpen={isMobileMenuOpen}
        onMobileMenuOpenChange={setIsMobileMenuOpen}
        onSelectNav={handleSelectNav}
        onTriggerPreviewNotice={setNotice}
      />
      {/* غیرفعال‌سازی موقت بخش اصلی هنگام باز بودن منوی موبایل برای حبس فوکوس داخل دیالوگ */}
      <main id="main-content" inert={isMobileMenuOpen || undefined}>
        <HeroSection onTriggerPreviewNotice={setNotice} />
        <FeaturedCoffeesSection />
        <CoffeePhilosophySection onTriggerPreviewNotice={setNotice} />
        <CoffeeGuideSection />
        <RoastingProcessSection />
      </main>
      {/* فوتر ادیتوریال و نوار اعلان وضعیت پیش‌نمایش */}
      <SiteFooter isInert={isMobileMenuOpen} />
      <PhaseNotice notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}
