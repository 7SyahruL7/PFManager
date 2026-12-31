import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 flex items-center justify-center p-5"
          style={{ backgroundColor: 'var(--bg, #f4f6fa)', color: 'var(--ink, #10203d)' }}
        >
          <div
            className="w-full max-w-[400px] rounded-[24px] p-6 text-center shadow-xl border"
            style={{ backgroundColor: 'var(--card, #fff)', borderColor: 'var(--line, #e2e8f0)' }}
          >
            <h2 className="font-display text-[19px] font-bold mb-2">
              Terjadi Gangguan Aplikasi
            </h2>
            <p className="text-[13px] mb-4" style={{ color: 'var(--mut, #64748b)' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer"
              style={{
                backgroundColor: 'var(--gold, #eab308)',
                color: 'var(--hero, #10203d)',
              }}
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
