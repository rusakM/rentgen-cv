import { ErrorCode } from '@shared/enums';
import { useTranslate } from '@tolgee/react';
import { FileText, Trash2 } from 'lucide-react';
import { useCallback, useRef, useState, type ChangeEvent, type DragEvent, type ReactElement } from 'react';
import scannerDocIcon from '../../assets/icons/scanner-doc.svg';
import { getTranslatedErrorMessage } from '../../helpers/errorMessages';
import { formatFileSize } from '../../helpers/formatters';
import styles from './pdf-dropzone.module.scss';

export const MAX_PDF_FILE_BYTES = 5 * 1024 * 1024;

export interface PdfDropzoneProps {
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
}

export function validatePdfFile(file: File): ErrorCode.INVALID_FILE_FORMAT | ErrorCode.FILE_TOO_LARGE | null {
  const hasPdfExtension = file.name.trim().toLowerCase().endsWith('.pdf');
  const hasValidMime = file.type === '' || file.type === 'application/pdf';
  if (!hasPdfExtension || !hasValidMime || file.size === 0) {
    return ErrorCode.INVALID_FILE_FORMAT;
  }
  if (file.size > MAX_PDF_FILE_BYTES) {
    return ErrorCode.FILE_TOO_LARGE;
  }
  return null;
}

function buildDropzoneClassName(isDragging: boolean): string {
  return [styles.dropzone, isDragging ? styles.dropzoneDragging : ''].filter(Boolean).join(' ');
}

export default function PdfDropzone({ selectedFile, onFileSelect, disabled = false }: PdfDropzoneProps): ReactElement {
  const { t } = useTranslate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<ErrorCode | null>(null);

  const processCandidateFile = useCallback(
    (candidate: File | undefined): void => {
      if (!candidate) {
        return;
      }
      const errorCode = validatePdfFile(candidate);
      if (errorCode) {
        setValidationError(errorCode);
        return;
      }
      setValidationError(null);
      onFileSelect(candidate);
    },
    [onFileSelect],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const candidate = event.target.files?.[0];
      processCandidateFile(candidate);
      event.target.value = '';
    },
    [processCandidateFile],
  );

  const handleOpenPicker = useCallback((): void => {
    if (!disabled) {
      inputRef.current?.click();
    }
  }, [disabled]);

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLButtonElement>): void => {
      event.preventDefault();
      if (!disabled) {
        setIsDragging(true);
      }
    },
    [disabled],
  );

  const handleDragLeave = useCallback((): void => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLButtonElement>): void => {
      event.preventDefault();
      setIsDragging(false);
      if (disabled) {
        return;
      }
      const candidate = event.dataTransfer.files?.[0];
      processCandidateFile(candidate);
    },
    [disabled, processCandidateFile],
  );

  const handleRemoveFile = useCallback((): void => {
    setValidationError(null);
    onFileSelect(null);
  }, [onFileSelect]);

  return (
    <div className={styles.wrapper}>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className={styles.hiddenInput}
        data-testid="pdf-file-input"
        aria-label={t('home.form.fileInputLabel', 'Wybierz plik CV w formacie PDF')}
        disabled={disabled}
        onChange={handleInputChange}
      />

      {selectedFile ? (
        <div className={styles.selectedCard}>
          <div className={styles.fileInfo}>
            <span className={styles.fileIconWrap} aria-hidden="true">
              <FileText size={20} />
            </span>
            <div className={styles.fileMeta}>
              <span className={styles.fileName} title={selectedFile.name}>
                {selectedFile.name}
              </span>
              <span className={styles.fileSize}>{formatFileSize(selectedFile.size)}</span>
            </div>
          </div>

          <button type="button" className={styles.removeButton} disabled={disabled} onClick={handleRemoveFile}>
            <Trash2 size={15} aria-hidden="true" />
            <span>{t('home.form.removeFile', 'Usuń')}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={buildDropzoneClassName(isDragging)}
          disabled={disabled}
          onClick={handleOpenPicker}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <img src={scannerDocIcon} alt="" className={styles.scannerIcon} />
          <p className={styles.dropzoneTitle}>{t('home.form.dropzoneTitle', 'Przeciągnij plik PDF lub kliknij, aby wybrać')}</p>
          <p className={styles.dropzoneHint}>
            {t('home.form.dropzoneHint', 'Obsługiwane pliki: .pdf (maks. 5 MB) • Sprawdzamy czytelność tekstu')}
          </p>
        </button>
      )}

      {validationError && (
        <p className={styles.errorAlert} role="alert">
          {getTranslatedErrorMessage(t, validationError)}
        </p>
      )}
    </div>
  );
}
