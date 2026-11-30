import { Component, type ReactNode } from "react";
import { createError, type BlockQuiltError } from "../errors";

interface Props {
  path: string;
  blockType: string;
  /** Changes when the block changes, so a fixed block can render again. */
  resetKey: unknown;
  onError: (error: BlockQuiltError) => void;
  renderFallback: (error: BlockQuiltError) => ReactNode;
  children: ReactNode;
}

interface State {
  cause: unknown;
  hasError: boolean;
}

/**
 * Isolates each block: if a (custom) component throws, only that block is
 * replaced by the fallback and `onError` receives a RENDER_ERROR.
 */
export class BlockErrorBoundary extends Component<Props, State> {
  override state: State = { cause: undefined, hasError: false };

  static getDerivedStateFromError(cause: unknown): State {
    return { cause, hasError: true };
  }

  override componentDidCatch(cause: unknown) {
    this.props.onError(this.toError(cause));
  }

  override componentDidUpdate(prev: Props) {
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ cause: undefined, hasError: false });
    }
  }

  private toError(cause: unknown): BlockQuiltError {
    const reason = cause instanceof Error ? cause.message : String(cause);
    return createError(
      "RENDER_ERROR",
      `Block "${this.props.blockType}" failed to render: ${reason}`,
      {
        path: this.props.path,
        blockType: this.props.blockType,
        cause,
      },
    );
  }

  override render() {
    if (this.state.hasError) return this.props.renderFallback(this.toError(this.state.cause));
    return this.props.children;
  }
}
