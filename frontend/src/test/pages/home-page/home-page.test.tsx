import { ErrorCode, ReportLanguage, TargetMarket } from '@shared/enums';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosHeaders } from 'axios';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalReportsProvider } from '../../../context/local-reports-context';
import { UiProvider } from '../../../context/ui-context';
import HomePage from '../../../pages/home-page/home-page';

const {
  analyzeCvMock,
  prepareForSubmissionMock,
  startTrackingReportMock,
  resetTrackingMock,
  getLanguageMock,
  socketStateRef,
} = vi.hoisted(() => ({
  analyzeCvMock: vi.fn(),
  prepareForSubmissionMock: vi.fn(),
  startTrackingReportMock: vi.fn(),
  resetTrackingMock: vi.fn(),
  getLanguageMock: vi.fn<() => string>(() => 'pl'),
  socketStateRef: {
    current: {
      socketId: 'sock-live-1' as string | null,
      isConnected: true,
    },
  },
}));

vi.mock('@tolgee/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tolgee/react')>();
  return {
    ...actual,
    useTolgee: () => ({
      getLanguage: getLanguageMock,
      changeLanguage: vi.fn().mockResolvedValue(undefined),
    }),
    useTranslate: () => ({
      t: (_key: string, defaultValue?: string): string => defaultValue ?? _key,
    }),
  };
});

vi.mock('../../../translations', () => ({
  default: {
    getLanguage: getLanguageMock,
    changeLanguage: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api')>();
  return {
    ...actual,
    analyzeCv: analyzeCvMock,
  };
});

vi.mock('../../../hooks/useAnalysisSocket', () => ({
  useAnalysisSocket: () => ({
    socketId: socketStateRef.current.socketId,
    isConnected: socketStateRef.current.isConnected,
    activeReportId: null,
    progressEvent: null,
    completedEvent: null,
    errorEvent: null,
    prepareForSubmission: prepareForSubmissionMock,
    startTrackingReport: startTrackingReportMock,
    resetTracking: resetTrackingMock,
  }),
}));

vi.mock('../../../components/turnstile-widget/turnstile-widget', () => ({
  default: function MockTurnstileWidget({
    onTokenChange,
    resetKey,
  }: {
    onTokenChange: (token: string | null) => void;
    resetKey: number;
  }): ReactElement {
    return (
      <div data-testid="mock-turnstile" data-reset-key={String(resetKey)}>
        <button type="button" onClick={() => onTokenChange('turnstile-token-ok')}>
          Complete Turnstile
        </button>
      </div>
    );
  },
}));

function renderHomePage(): void {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LocalReportsProvider>
        <UiProvider>
          <HomePage />
        </UiProvider>
      </LocalReportsProvider>
    </MemoryRouter>,
  );
}

function createAxiosApiError(code: ErrorCode, status: number, message: string): AxiosError {
  const headers = {} as AxiosHeaders;
  return new AxiosError(message, 'ERR_BAD_REQUEST', undefined, undefined, {
    data: { code, message },
    status,
    statusText: 'Error',
    headers,
    config: { headers },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  getLanguageMock.mockReturnValue('pl');
  socketStateRef.current = { socketId: 'sock-live-1', isConnected: true };
});

describe('HomePage scan form', () => {
  it('keeps CTA disabled until file, Turnstile token, and socket are ready, then submits form with Tolgee language and resets Turnstile', async () => {
    getLanguageMock.mockReturnValue('en');
    analyzeCvMock.mockResolvedValue({ reportId: 'rep-created-1' });
    const user = userEvent.setup();
    renderHomePage();

    const submitButton = screen.getByRole('button', { name: /Prześwietl moje CV za darmo/i });
    expect(submitButton).toBeDisabled();

    // Expand job description accordion and verify live 0 / 10 000 counter
    await user.click(screen.getByRole('button', { name: /Wklej treść ogłoszenia/i }));
    expect(screen.getByText('0 / 10 000')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), 'React TypeScript');
    expect(screen.getByText('16 / 10 000')).toBeInTheDocument();

    // Switch market to US/UK Global
    await user.click(screen.getByLabelText(/USA \/ UK \/ Global Remote/i));

    // Attach valid PDF
    const pdfFile = new File(['%PDF-1.4 content'], 'resume.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('pdf-file-input'), { target: { files: [pdfFile] } });
    expect(submitButton).toBeDisabled();

    // Complete Turnstile
    await user.click(screen.getByRole('button', { name: 'Complete Turnstile' }));
    expect(submitButton).toBeEnabled();

    await user.click(submitButton);

    expect(prepareForSubmissionMock).toHaveBeenCalledTimes(1);
    expect(analyzeCvMock).toHaveBeenCalledWith({
      cvFile: pdfFile,
      targetMarket: TargetMarket.US_UK_GLOBAL,
      language: ReportLanguage.EN,
      socketId: 'sock-live-1',
      turnstileToken: 'turnstile-token-ok',
      jobDescription: 'React TypeScript',
    });
    expect(startTrackingReportMock).toHaveBeenCalledWith('rep-created-1');
    expect(screen.getByTestId('mock-turnstile')).toHaveAttribute('data-reset-key', '1');
  });

  it('displays translated alert and resets Turnstile token on 429 RATE_LIMIT_EXCEEDED error', async () => {
    analyzeCvMock.mockRejectedValue(createAxiosApiError(ErrorCode.RATE_LIMIT_EXCEEDED, 429, 'Daily limit reached'));
    const user = userEvent.setup();
    renderHomePage();

    const pdfFile = new File(['%PDF-1.4 content'], 'resume.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('pdf-file-input'), { target: { files: [pdfFile] } });
    await user.click(screen.getByRole('button', { name: 'Complete Turnstile' }));
    await user.click(screen.getByRole('button', { name: /Prześwietl moje CV za darmo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/limit 3 darmowych skanów/i);
    expect(resetTrackingMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('mock-turnstile')).toHaveAttribute('data-reset-key', '1');
  });

  it('displays translated alert on 403 TURNSTILE_FAILED error', async () => {
    analyzeCvMock.mockRejectedValue(createAxiosApiError(ErrorCode.TURNSTILE_FAILED, 403, 'Turnstile failed'));
    const user = userEvent.setup();
    renderHomePage();

    const pdfFile = new File(['%PDF-1.4 content'], 'resume.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('pdf-file-input'), { target: { files: [pdfFile] } });
    await user.click(screen.getByRole('button', { name: 'Complete Turnstile' }));
    await user.click(screen.getByRole('button', { name: /Prześwietl moje CV za darmo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Cloudflare Turnstile/i);
    expect(screen.getByTestId('mock-turnstile')).toHaveAttribute('data-reset-key', '1');
  });
});
