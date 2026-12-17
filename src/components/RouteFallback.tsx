/** مشخصات ورودی وضعیت بارگذاری موقت مسیرهای تنبل */
interface RouteFallbackProps {
  label?: string;
}

/**
 * جایگزین مینیمال و همسو با هویت بصری NOKAM هنگام بارگذاری چانک صفحات فرعی،
 * همراه با ارتفاع رزروشده برای جلوگیری از پرش چیدمان (CLS).
 */
export function RouteFallback({ label = 'Loading view' }: RouteFallbackProps) {
  return (
    <section
      className="nokam-route-fallback"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="nokam-container nokam-route-fallback__inner">
        <span className="nokam-route-fallback__rule" aria-hidden="true" />
        <p className="nokam-route-fallback__label">{label}</p>
      </div>
    </section>
  );
}
