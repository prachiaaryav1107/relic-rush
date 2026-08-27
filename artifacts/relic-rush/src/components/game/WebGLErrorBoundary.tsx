import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export default class WebGLErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#1a0e08",
            color: "#d4a96a",
            fontFamily: "'Segoe UI', sans-serif",
            flexDirection: "column",
            gap: 16,
            padding: 40,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 48 }}>🏜️</div>
          <h2 style={{ color: "#ffd700", margin: 0 }}>WebGL Required</h2>
          <p style={{ color: "#aaa", maxWidth: 400, margin: 0 }}>
            Relic Rush needs WebGL to run. Please open this page in a modern browser with
            hardware acceleration enabled.
          </p>
          <p style={{ color: "#666", fontSize: 12, margin: 0 }}>
            {this.state.errorMessage}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
