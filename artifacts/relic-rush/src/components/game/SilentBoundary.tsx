import { Component, ReactNode } from "react";

/**
 * Tiny error boundary that silently swallows the failure and renders
 * nothing in its place. Used to wrap optional, network-dependent
 * children inside the R3F canvas (e.g. drei's `<Environment>`, which
 * fetches an HDR file from a CDN and throws if the fetch fails).
 *
 * Without this, a failed HDR fetch propagates up to `<CanvasImpl>` and
 * tears down the entire WebGL scene. With it, the game keeps running
 * using its regular ambient/directional/hemisphere lights.
 */
interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class SilentBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    if (typeof console !== "undefined") {
      console.warn("[SilentBoundary] suppressed:", error.message);
    }
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}
