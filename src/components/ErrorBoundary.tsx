import React from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { clearDemoStateStorage } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  confirmReset: boolean;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      confirmReset: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Caught UI error:', error.message, info.componentStack);
  }

  handleTryAgain = (): void => {
    this.setState({ hasError: false, message: '', confirmReset: false });
  };

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetAndReload = (): void => {
    clearDemoStateStorage();
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF9] px-4 py-12 text-[#1C1917]">
        <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold text-[#C25A06]">Swiggy Campus Pods · Recovery</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1917]">
            Something went wrong displaying this view
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
            Your saved demo data is safe unless browser storage became corrupted. You can retry rendering, reload the app, or restore default Adamas University sample data.
          </p>

          {this.state.message && (
            <div className="mt-4 rounded-xl bg-[#F7F4EE] px-3.5 py-2.5 text-xs text-[#57534E]">
              Details: <span className="font-medium text-[#1C1917]">{this.state.message}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleTryAgain}
              className="rounded-xl bg-[#FC8019] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-stone-50"
            >
              <RefreshCw className="h-4 w-4" />
              Reload App
            </button>
          </div>

          <div className="mt-5 border-t border-stone-100 pt-4 text-xs text-[#78716C]">
            {!this.state.confirmReset ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                className="inline-flex items-center gap-1.5 font-semibold text-[#57534E] hover:text-[#B4412E]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset demo data and reload
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[#57534E]">This clears saved local demo pods and reloads defaults.</span>
                <button
                  type="button"
                  onClick={this.handleResetAndReload}
                  className="font-semibold text-[#B4412E] underline underline-offset-2"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => this.setState({ confirmReset: false })}
                  className="text-[#78716C] hover:text-[#1C1917]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
}
