import { useTranslate } from '@tolgee/react';
import { ChevronDown } from 'lucide-react';
import { useCallback, useState, type ChangeEvent, type ReactElement } from 'react';
import styles from './job-description-accordion.module.scss';

export const MAX_JOB_DESCRIPTION_CHARS = 10_000;

export interface JobDescriptionAccordionProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

function invertBoolean(value: boolean): boolean {
  return !value;
}

function formatWithSpaces(count: number): string {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function buildChevronClassName(isOpen: boolean): string {
  return [styles.chevron, isOpen ? styles.chevronOpen : ''].filter(Boolean).join(' ');
}

export default function JobDescriptionAccordion({ value, onChange, disabled = false }: JobDescriptionAccordionProps): ReactElement {
  const { t } = useTranslate();
  const [isOpen, setIsOpen] = useState<boolean>(value.length > 0);

  const toggleAccordion = useCallback((): void => {
    setIsOpen(invertBoolean);
  }, []);

  const handleTextChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      onChange(event.target.value.slice(0, MAX_JOB_DESCRIPTION_CHARS));
    },
    [onChange],
  );

  return (
    <div className={styles.container}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={isOpen}
        aria-controls="job-description-panel"
        onClick={toggleAccordion}
      >
        <span>
          {t('home.form.jobAccordionLabel', '+ Wklej treść ogłoszenia o pracę (zalecane — odblokuje analizę słów kluczowych)')}
        </span>
        <ChevronDown size={18} className={buildChevronClassName(isOpen)} aria-hidden="true" />
      </button>

      {isOpen && (
        <div id="job-description-panel" className={styles.panel}>
          <div className={styles.fieldWrap}>
            <textarea
              className={styles.textarea}
              aria-label={t('home.form.jobTextareaLabel', 'Treść ogłoszenia o pracę')}
              placeholder={t(
                'home.form.jobPlaceholder',
                'Wklej tutaj treść oferty pracy lub wymagania stanowiska, aby sprawdzić dopasowanie kompetencji...',
              )}
              maxLength={MAX_JOB_DESCRIPTION_CHARS}
              value={value}
              disabled={disabled}
              onChange={handleTextChange}
            />
            <div className={styles.counterRow}>
              <span className={styles.counter}>
                {formatWithSpaces(value.length)} / {formatWithSpaces(MAX_JOB_DESCRIPTION_CHARS)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
