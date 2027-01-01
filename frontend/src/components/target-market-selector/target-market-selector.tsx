import { TargetMarket } from '@shared/enums';
import { useTranslate } from '@tolgee/react';
import { useCallback, type ChangeEvent, type ReactElement } from 'react';
import styles from './target-market-selector.module.scss';

export interface TargetMarketSelectorProps {
  value: TargetMarket;
  onChange: (market: TargetMarket) => void;
  disabled?: boolean;
}

function buildCardClassName(isSelected: boolean): string {
  return [styles.card, isSelected ? styles.cardSelected : ''].filter(Boolean).join(' ');
}

function buildIndicatorClassName(isSelected: boolean): string {
  return [styles.radioIndicator, isSelected ? styles.radioIndicatorSelected : ''].filter(Boolean).join(' ');
}

function buildTitleClassName(isSelected: boolean): string {
  return [styles.cardTitle, isSelected ? styles.cardTitleSelected : ''].filter(Boolean).join(' ');
}

export default function TargetMarketSelector({ value, onChange, disabled = false }: TargetMarketSelectorProps): ReactElement {
  const { t } = useTranslate();
  const isPlSelected = value === TargetMarket.PL_EU;
  const isGlobalSelected = value === TargetMarket.US_UK_GLOBAL;

  const handleMarketChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      onChange(event.target.value as TargetMarket);
    },
    [onChange],
  );

  return (
    <fieldset className={styles.fieldset} disabled={disabled}>
      <legend className={styles.legend}>{t('home.form.marketLabel', 'Wybierz rynek docelowy aplikacji:')}</legend>

      <div className={styles.grid}>
        <label className={buildCardClassName(isPlSelected)}>
          <input
            type="radio"
            name="targetMarket"
            value={TargetMarket.PL_EU}
            checked={isPlSelected}
            className={styles.radioInput}
            onChange={handleMarketChange}
          />
          <span className={buildIndicatorClassName(isPlSelected)} aria-hidden="true">
            {isPlSelected && <span className={styles.radioDot} />}
          </span>
          <span className={styles.textGroup}>
            <span className={buildTitleClassName(isPlSelected)}>{t('home.form.marketPlTitle', 'Polska / UE')}</span>
            <span className={styles.cardDesc}>
              {t('home.form.marketPlDesc', 'Uwzględnia standardy europejskie, klauzulę RODO, certyfikaty i opcjonalne zdjęcie')}
            </span>
          </span>
        </label>

        <label className={buildCardClassName(isGlobalSelected)}>
          <input
            type="radio"
            name="targetMarket"
            value={TargetMarket.US_UK_GLOBAL}
            checked={isGlobalSelected}
            className={styles.radioInput}
            onChange={handleMarketChange}
          />
          <span className={buildIndicatorClassName(isGlobalSelected)} aria-hidden="true">
            {isGlobalSelected && <span className={styles.radioDot} />}
          </span>
          <span className={styles.textGroup}>
            <span className={buildTitleClassName(isGlobalSelected)}>{t('home.form.marketGlobalTitle', 'USA / UK / Global Remote')}</span>
            <span className={styles.cardDesc}>
              {t('home.form.marketGlobalDesc', 'Rygorystyczne normy anglosaskie, zakaz zdjęć, automatyczne filtry ATS')}
            </span>
          </span>
        </label>
      </div>
    </fieldset>
  );
}
