import React from 'react';
import type { Language } from '../types';
import { getTranslations } from '../utils/i18n';
import {
  openUpdateDownloadUrl,
  type UpdateCheckResult,
} from '../utils/updateChecker';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon } from './AppIcon';

interface UpdateModalProps {
  update: UpdateCheckResult | null;
  lang: Language;
  onDismiss: (rememberVersion: boolean) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  update,
  lang,
  onDismiss,
}) => {
  const isVisible = Boolean(
    update && update.status === 'update-available' && update.latestVersion
  );
  useScrollLock(isVisible);

  if (!isVisible || !update || !update.latestVersion) {
    return null;
  }

  const t = getTranslations(lang);
  const targetUrl = update.downloadUrl || update.releasePageUrl;

  const handleDownload = () => {
    if (targetUrl) {
      openUpdateDownloadUrl(targetUrl);
    }
    onDismiss(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      onClick={() => onDismiss(true)}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-2xl dark:shadow-none p-5 flex flex-col gap-4 animate-popover-enter overscroll-contain touch-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl accent-pill inline-flex items-center justify-center shrink-0">
              <AppIcon name="download" size={21} />
            </span>
            <div className="min-w-0">
              <h2
                id="update-modal-title"
                className="font-headline text-[17px] font-bold text-light-on-surface dark:text-dark-on-surface truncate"
              >
                {t.updateAvailableTitle}
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.updateAvailableSubtitle(update.latestVersion, update.currentVersion)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(true)}
            aria-label={t.close}
            className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        {/* Version Pill */}
        <div className="flex items-center gap-2">
          <span
            dir="ltr"
            className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-card-low font-num text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            v{update.currentVersion}
          </span>
          <AppIcon
            name="arrow_forward"
            size={14}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
          <span
            dir="ltr"
            className="px-2.5 py-1 rounded-full accent-pill font-num text-[12px] font-bold"
          >
            v{update.latestVersion}
          </span>
        </div>

        {/* Release Notes */}
        <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/50 dark:border-dark-border p-3.5 max-h-48 overflow-y-auto overscroll-contain touch-pan-y">
          <p className="font-label text-[11px] font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
            {t.updateNotesLabel}
          </p>
          <p className="font-body text-[13px] leading-relaxed text-light-on-surface dark:text-dark-on-surface whitespace-pre-line">
            {update.releaseNotes || t.updateNoNotes}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onDismiss(true)}
            className="px-4 py-2.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-label text-label-md text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform"
          >
            {t.updateLaterBtn}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-md font-semibold active:scale-95 transition-transform"
          >
            <AppIcon name="download" size={16} />
            <span>{t.updateDownloadBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
