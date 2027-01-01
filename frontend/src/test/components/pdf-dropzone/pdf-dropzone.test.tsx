import { ErrorCode } from '@shared/enums';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PdfDropzone, { MAX_PDF_FILE_BYTES, validatePdfFile } from '../../../components/pdf-dropzone/pdf-dropzone';

vi.mock('@tolgee/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tolgee/react')>();
  return {
    ...actual,
    useTranslate: () => ({
      t: (_key: string, defaultValue?: string): string => defaultValue ?? _key,
    }),
  };
});

function createMockFile(name: string, sizeBytes: number, type: string): File {
  const file = new File(['%PDF-1.4 sample'], name, { type });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('validatePdfFile', () => {
  it('rejects non-PDF files with INVALID_FILE_FORMAT', () => {
    const docxFile = createMockFile('resume.docx', 1024, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect(validatePdfFile(docxFile)).toBe(ErrorCode.INVALID_FILE_FORMAT);
  });

  it('rejects PDF files larger than 5 MB with FILE_TOO_LARGE', () => {
    const hugePdf = createMockFile('huge.pdf', MAX_PDF_FILE_BYTES + 1, 'application/pdf');
    expect(validatePdfFile(hugePdf)).toBe(ErrorCode.FILE_TOO_LARGE);
  });

  it('accepts valid PDF files up to 5 MB', () => {
    const validPdf = createMockFile('Jan_Kowalski_CV.pdf', 512 * 1024, 'application/pdf');
    expect(validatePdfFile(validPdf)).toBeNull();
  });
});

describe('PdfDropzone', () => {
  it('shows inline error for invalid file and clears file when remove button is clicked', async () => {
    const onFileSelect = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<PdfDropzone selectedFile={null} onFileSelect={onFileSelect} />);

    const fileInput = screen.getByTestId('pdf-file-input');
    const badFile = createMockFile('photo.png', 4096, 'image/png');
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(onFileSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    const validFile = createMockFile('Jan_Kowalski_CV.pdf', 412 * 1024, 'application/pdf');
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(onFileSelect).toHaveBeenCalledWith(validFile);

    rerender(<PdfDropzone selectedFile={validFile} onFileSelect={onFileSelect} />);
    expect(screen.getByText('Jan_Kowalski_CV.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Usuń/i }));
    expect(onFileSelect).toHaveBeenCalledWith(null);
  });
});
