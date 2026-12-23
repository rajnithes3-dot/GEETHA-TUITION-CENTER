import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, ErrorBoundaryState> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('GTC ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl bg-white border border-neutral-200 p-6 shadow-sm space-y-4">
            <h1 className="text-lg font-extrabold text-[#A31C1B]">GTC Application Notice</h1>
            <p className="text-sm text-neutral-700 leading-relaxed">
              Something interrupted this view. Your saved records remain intact.
            </p>
            <pre className="rounded-lg bg-neutral-100 p-3 text-[11px] font-mono text-neutral-700 overflow-x-auto whitespace-pre-wrap">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#171717] px-4 py-2 text-xs font-bold text-white hover:bg-[#39C95A] hover:text-[#171717] transition"
            >
              Reload GTC Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
