import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { PreviewNoticePayload } from './SiteHeader';

/** مشخصات ورودی کامپوننت نوار اعلان */
interface PhaseNoticeProps {
  notice: PreviewNoticePayload | null;
  onDismiss: () => void;
}

/**
 * اعلان دسترسی‌پذیر (aria-live) که فقط هنگام کلیک کاربر روی لینک‌ها یا آیکون‌های
 * پیش‌نمایش فاز اول ظاهر می‌شود و با کلیک یا کلید Escape بسته می‌شود.
 */
export function PhaseNotice({ notice, onDismiss }: PhaseNoticeProps) {
  // امکان بستن اعلان فعال از طریق کلید Escape برای کاربران کیبورد
  useEffect(() => {
    if (!notice) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notice, onDismiss]);

  // در صورت نبود پیام فعال، هیچ المانی در DOM رندر نمی‌شود
  if (!notice) {
    return null;
  }

  return (
    <div className="nokam-notice-region" role="status" aria-live="polite">
      <div className="nokam-notice">
        {/* متن عنوان و توضیح اعلان وضعیت */}
        <div className="nokam-notice__content">
          <p className="nokam-notice__title">{notice.title}</p>
          <p className="nokam-notice__message">{notice.message}</p>
        </div>
        {/* دکمه بستن دستی نوار اعلان */}
        <button
          type="button"
          className="nokam-notice__close"
          aria-label="Dismiss notice"
          onClick={onDismiss}
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
