import { Component } from 'react';

export default class ChartErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Chart render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-[260px] flex items-center justify-center rounded-lg border border-dashed border-outline-variant bg-surface-low/50 px-4 text-center text-sm text-text-body">
          {this.props.fallback || 'Chart could not be displayed. Stats above are still live.'}
        </div>
      );
    }
    return this.props.children;
  }
}
