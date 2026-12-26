import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMsg = error?.message || 'An unexpected error occurred.';
    let parsedMsg = rawMsg;
    try {
      const parsed = JSON.parse(rawMsg) as { error?: string };
      if (parsed?.error) {
        parsedMsg = parsed.error;
      }
    } catch {
      // Plain error message
    }

    const isQuotaError =
      parsedMsg.toLowerCase().includes('quota exceeded') ||
      parsedMsg.toLowerCase().includes('resource_exhausted');

    return {
      hasError: true,
      message: parsedMsg,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '', isQuotaError: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-[#1F050B] text-[#FFF8F0] flex items-center justify-center p-6">
        <div className="frost-panel max-w-md w-full rounded-3xl p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E63946]/20 text-[#E63946]">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#FFF8F0]">
            {this.state.isQuotaError ? 'Daily Database Quota Reached' : 'Something Interrupted the Party'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#E8D5CE]">
            {this.state.isQuotaError
              ? 'Firestore has reached its free daily quota limit for this project. Quotas reset at midnight Pacific time, or you can upgrade the Firebase project plan.'
              : this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4C430] px-5 py-2.5 text-sm font-bold text-[#1F050B] transition hover:bg-[#FFE082] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }
}
