import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#07050a] text-[#fefce8] p-6">
        <div className="max-w-md w-full rounded-3xl border border-[#f5d77a]/30 bg-[#140f17] p-7 text-center shadow-2xl">
          <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-[#d4af37]/20 flex items-center justify-center text-[#f5d77a]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold tracking-tight">Something went wrong</h2>
          <p className="mt-2 text-xs text-[#cbbd9b] leading-relaxed break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold text-[#090704]"
            style={{ background: 'linear-gradient(135deg, #d4af37, #f5d77a)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reload Vs Music
          </button>
        </div>
      </div>
    );
  }
}
